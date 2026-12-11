import { createPublicClient, http, encodeFunctionData, getAddress } from 'viem';
import { base } from 'viem/chains';
const POOL = '0x60661b315553EB81872deEA9a66d567Cf0CCd33B';
const R2 = getAddress('0x2626664c2603336E57B271c5C0b26F421741e481');
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const client = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
const norm = (a) => getAddress(a, { strict: false });
const QUOTERS = ['0x3d4e44Eb1374240CE5F1B871ab261CD16635f0c8', '0x61f29E57f6F12cd26415E29Fafb4b5bFCb40E8Fa'].map(norm);
const QUOTER_ABI = [{ type:'function', name:'quoteExactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},
  {name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}],
  outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksLoaded',type:'uint32'},{name:'sqrtPriceX96Start',type:'uint160'}] }];
const params = { tokenIn: USDC, tokenOut: NVDA, amountIn: 1000000n, fee: 3000n, sqrtPriceLimitX96: 0n };
const data = encodeFunctionData({ abi: QUOTER_ABI, functionName: 'quoteExactInputSingle', args: [params] });
let quoted = null;
for (const q of QUOTERS) {
  try {
    const out = await client.call({ to: q, data });
    const raw = BigInt(out.data.slice(2, 66));
    console.log('quoter', q, '→ out:', raw.toString(), '=', Number(raw) / 1e8, 'NVDAc per $1');
    quoted = raw; break;
  } catch (e) { console.log('quoter', q, '→', String(e).slice(0, 90)); }
}
// direct router simulation with decoded revert
const ROUTER_ABI = [{ type:'function', name:'exactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},
  {name:'recipient',type:'address'},{name:'deadline',type:'uint256'},{name:'amountIn',type:'uint256'},
  {name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}], outputs:[{name:'amountOut',type:'uint256'}] }];
const FROM = '0xFf54BDBE47ddf41F32f130fcF14D98503ea825a6';
const minOut = quoted ? (quoted * 9700n) / 10000n : 1n;
const swapData = encodeFunctionData({ abi: ROUTER_ABI, functionName: 'exactInputSingle', args: [{ tokenIn: USDC, tokenOut: NVDA, fee: 3000n, recipient: FROM, deadline: Math.floor(Date.now()/1000) + 600, amountIn: 1000000n, amountOutMinimum: minOut, sqrtPriceLimitX96: 0n }] });
try {
  const out = await client.call({ to: R2, data: swapData, account: FROM });
  console.log('router sim success, out:', BigInt(out.data.slice(2, 66)).toString());
} catch (e) {
  const m = String(e);
  const r = m.match(/Reverted data: (0x[0-9a-fA-F]*)/) || m.match(/revert data[^0x]*(0x[0-9a-fA-F]*)/) || m.match(/raw revert data: (0x[0-9a-fA-F]*)/i);
  console.log('router sim revert data:', r ? r[1] : '(none extracted)');
  console.log(m.slice(0, 300));
}
