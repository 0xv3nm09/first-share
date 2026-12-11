import { createPublicClient, http, encodeFunctionData, keccak256, toHex } from 'viem';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
const FROM = env.DEPLOYER_ADDRESS;
const client = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
const ROUTER_ABI = [{ type:'function', name:'exactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},
  {name:'recipient',type:'address'},{name:'deadline',type:'uint256'},{name:'amountIn',type:'uint256'},
  {name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}], outputs:[{name:'amountOut',type:'uint256'}] }];
const data = encodeFunctionData({ abi: ROUTER_ABI, functionName: 'exactInputSingle', args: [
  { tokenIn: USDC, tokenOut: NVDA, fee: 3000n, recipient: FROM, deadline: BigInt(Math.floor(Date.now()/1000) + 600), amountIn: 1000000n, amountOutMinimum: 1n, sqrtPriceLimitX96: 0n }] });
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });
// bare
try {
  const out = await client.call({ to: ROUTER, data, account: FROM });
  console.log('BARE sim SUCCESS → out:', BigInt(out.data.slice(2,66)).toString(), 'raw NVDAc');
} catch (e) {
  const raw = e.cause?.data ?? e.data ?? null;
  console.log('BARE sim REVERT | raw revert data:', raw ?? '(none)');
}
// suffixed
try {
  const out = await client.call({ to: ROUTER, data: data + SUFFIX.slice(2), account: FROM });
  console.log('SUFFIXED sim SUCCESS → out:', BigInt(out.data.slice(2,66)).toString(), 'raw NVDAc');
} catch (e) {
  const raw = e.cause?.data ?? e.data ?? null;
  console.log('SUFFIXED sim REVERT | raw revert data:', raw ?? '(none)');
}
