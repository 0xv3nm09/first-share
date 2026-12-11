import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const UNIVERSAL = '0x6fF5693b99212Da76ad316178A184AB56D299b43';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });
async function send(label, to, abi, fn, args) {
  const data = encodeFunctionData({ abi, functionName: fn, args });
  const attributed = data + SUFFIX.slice(2);
  if (!Attribution.fromData(attributed).codes?.includes(env.BUILDER_CODE)) throw new Error(label + ': suffix missing');
  const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'latest' });
  const hash = await wallet.sendTransaction({ to, data: attributed, account, nonce });
  const r = await client.waitForTransactionReceipt({ hash });
  console.log(`${label}: ${r.status} gas=${r.gasUsed} tx=${hash}`);
  if (r.status !== 'success') throw new Error(label + ' reverted');
  return r;
}
// 1. Permit2 allowance for UniversalRouter
await send('Permit2 approve UniversalRouter', PERMIT2, [{type:'function',name:'approve',stateMutability:'nonpayable',inputs:[{name:'token',type:'address'},{name:'spender',type:'address'},{name:'amount',type:'uint160'},{name:'expiration',type:'uint48'}],outputs:[]}], 'approve', [USDC, UNIVERSAL, 2n**160n-1n, 2n**48n-1n]);
// 2. UniversalRouter: V3_SWAP_EXACT_IN command 0x0b
const commands = '0x0b';
const v3Path = USDC + '000bb8' + NVDA.slice(2); // USDC -> fee 3000 -> NVDAc
const inputs = [encodeFunctionData({ abi: [{ type:'function', name:'V3_SWAP_EXACT_IN', inputs:[
  {name:'recipient',type:'address'},{name:'amountIn',type:'uint256'},{name:'amountOutMinimum',type:'uint256'},{name:'path',type:'bytes'},{name:'flags',type:'uint8'}]}], args: [
  '0x0000000000000000000000000000000000000001', // MSG_SENDER flag
  1000000n, 700000n, v3Path, 0 ] })];
const EXECUTE_ABI = [{ type:'function', name:'execute', stateMutability:'payable', inputs:[
  {name:'commands',type:'bytes'},{name:'inputs',type:'bytes[]'},{name:'deadline',type:'uint256'}], outputs:[] }];
const r = await send('UniversalRouter swap $1 USDC -> NVDAc', UNIVERSAL, EXECUTE_ABI, 'execute', [commands, inputs, BigInt(Math.floor(Date.now()/1000) + 600)]);
const bal = await client.call({ to: NVDA, data: encodeFunctionData({ abi: [{type:'function',name:'balanceOf',stateMutability:'view',inputs:[{type:'address'}],outputs:[{type:'uint256'}]}], functionName:'balanceOf', args:[account.address] }) });
console.log('NVDAc now in wallet (8dp):', Number(BigInt(bal.data))/1e8);
console.log('BUY COMPLETE');
