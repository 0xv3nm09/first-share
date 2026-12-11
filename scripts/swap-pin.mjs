import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });
const ROUTER_ABI = [{ type:'function', name:'exactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},
  {name:'recipient',type:'address'},{name:'deadline',type:'uint256'},{name:'amountIn',type:'uint256'},
  {name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}], outputs:[{name:'amountOut',type:'uint256'}] }];
const data = encodeFunctionData({ abi: ROUTER_ABI, functionName: 'exactInputSingle', args: [
  { tokenIn: USDC, tokenOut: NVDA, fee: 3000n, recipient: account.address, deadline: BigInt(Math.floor(Date.now()/1000) + 600), amountIn: 1000000n, amountOutMinimum: 753000n, sqrtPriceLimitX96: 0n }] });
const attributed = data + SUFFIX.slice(2);
if (!Attribution.fromData(attributed).codes?.includes(env.BUILDER_CODE)) throw new Error('suffix missing');
const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'latest' });
console.log('sending with pinned nonce', nonce);
const hash = await wallet.sendTransaction({ to: ROUTER, data: attributed, account, nonce });
const r = await client.waitForTransactionReceipt({ hash });
console.log(`swap: ${r.status} gas=${r.gasUsed} tx=${hash}`);
if (r.status !== 'success') throw new Error('swap reverted');
const bal = await client.call({ to: NVDA, data: encodeFunctionData({ abi: [{type:'function',name:'balanceOf',stateMutability:'view',inputs:[{type:'address'}],outputs:[{type:'uint256'}]}], functionName:'balanceOf', args:[account.address] }) });
console.log('NVDAc now in wallet (8dp):', Number(BigInt(bal.data))/1e8);
console.log('BUY COMPLETE');
