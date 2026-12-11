import { createPublicClient, http, encodeFunctionData, keccak256, toHex } from 'viem';
import { base } from 'viem/chains';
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
try {
  const out = await client.call({ to: ROUTER, data, account: FROM });
  console.log('SIM SUCCESS, out raw:', BigInt(out.data.slice(2, 66)).toString());
} catch (err) {
  // dig for revert data anywhere in the error
  const keys = new Set();
  const dig = (o, path) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' && /^0x[0-9a-fA-F]*$/.test(v) && v.length >= 10) console.log('revert data at', path + '.' + k, '=', v);
      else if (typeof v === 'object') dig(v, path + '.' + k);
    }
  };
  dig(err, 'err');
  console.log('---');
  console.log('error name:', err.name, '| message:', String(err).slice(0, 200));
}
// selector table
const sigs = ['Too little received()', 'Too much requested()', 'Insufficient liquidity(uint256,uint256)', 'AllowanceExpired(uint256)', 'InsufficientAllowance(uint256)', 'DeadlineExpired()', 'ExpiredDeadline()', 'NotDirectlyCallable()', 'V3InvalidSwap()', 'InvalidAddress()', 'NoContract()'];
for (const s of sigs) console.log('selector', keccak256(toHex(s)).slice(2, 10), '=', s);
