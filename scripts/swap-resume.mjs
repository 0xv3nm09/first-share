import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const QUOTER = '0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a';
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });
const maxU160 = 2n ** 160n - 1n;

async function send(label, to, abi, fn, args) {
  const data = encodeFunctionData({ abi, functionName: fn, args });
  const attributed = data + SUFFIX.slice(2);
  if (!Attribution.fromData(attributed).codes?.includes(env.BUILDER_CODE)) throw new Error(label + ': suffix missing');
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'pending' });
      const hash = await wallet.sendTransaction({ to, data: attributed, account, nonce });
      const r = await client.waitForTransactionReceipt({ hash });
      console.log(`${label}: ${r.status} gas=${r.gasUsed} tx=${hash}`);
      if (r.status !== 'success') throw new Error(label + ' reverted');
      return r;
    } catch (err) {
      if (String(err).includes('nonce too low') || String(err).includes('Nonce')) {
        console.log(`${label}: stale nonce, retrying…`);
        continue;
      }
      throw err;
    }
  }
  throw new Error(label + ': nonce retries exhausted');
}

// Permit2 allowance for the router
await send('Permit2 approve router', PERMIT2, [{type:'function',name:'approve',stateMutability:'nonpayable',inputs:[{name:'token',type:'address'},{name:'spender',type:'address'},{name:'amount',type:'uint160'},{name:'expiration',type:'uint48'}],outputs:[]}], 'approve', [USDC, ROUTER, maxU160, 0]);

// quote via the real QuoterV2
const QUOTER_ABI = [{ type:'function', name:'quoteExactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},
  {name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}],
  outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksLoaded',type:'uint32'},{name:'sqrtPriceX96Start',type:'uint160'}] }];
const qdata = encodeFunctionData({ abi: QUOTER_ABI, functionName: 'quoteExactInputSingle', args: [{ tokenIn: USDC, tokenOut: NVDA, amountIn: 1000000n, fee: 3000n, sqrtPriceLimitX96: 0n }] });
const out = await client.call({ to: QUOTER, data: qdata });
const quoted = BigInt(out.data.slice(2, 66));
console.log('quoted:', quoted.toString(), 'raw =', Number(quoted)/1e8, 'NVDAc per $1');
const minOut = (quoted * 9700n) / 10000n;

const ROUTER_ABI = [{ type:'function', name:'exactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},
  {name:'recipient',type:'address'},{name:'deadline',type:'uint256'},{name:'amountIn',type:'uint256'},
  {name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}], outputs:[{name:'amountOut',type:'uint256'}] }];
await send('swap $1 USDC -> NVDAc', ROUTER, ROUTER_ABI, 'exactInputSingle',
  [{ tokenIn: USDC, tokenOut: NVDA, fee: 3000n, recipient: account.address, deadline: BigInt(Math.floor(Date.now()/1000) + 600), amountIn: 1000000n, amountOutMinimum: minOut, sqrtPriceLimitX96: 0n }]);
const bal = await client.call({ to: NVDA, data: encodeFunctionData({ abi: [{type:'function',name:'balanceOf',stateMutability:'view',inputs:[{type:'address'}],outputs:[{type:'uint256'}]}], functionName:'balanceOf', args:[account.address] }) });
console.log('NVDAc now in wallet (8dp):', Number(BigInt(bal.data))/1e8);
console.log('BUY COMPLETE');
