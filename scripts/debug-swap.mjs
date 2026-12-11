import { createPublicClient, http, encodeFunctionData } from 'viem';
import { base } from 'viem/chains';
const POOL = '0x60661b315553EB81872deEA9a66d567Cf0CCd33B';
const R2 = '0x2626664c2603336E57B271c5C0b26F421741e481';
const R_OLD = '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const Q2 = '0x61f29E57f6F12cd26415E29Fafb4b5bFCb40E8Fa'; // QuoterV2 candidate (old address)
const client = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });

// which factory does each use? pool.factory must match the router's factory
const factoryAbi = [{ type:'function', name:'factory', stateMutability:'view', inputs:[], outputs:[{type:'address'}] }];
const poolFactory = await client.readContract({ address: POOL, abi: factoryAbi, functionName: 'factory' });
let r2Factory = '?', rOldFactory = '?';
try { r2Factory = await client.readContract({ address: R2, abi: factoryAbi, functionName: 'factory' }); } catch (e) { r2Factory = 'ERR ' + String(e).slice(0, 60); }
try { rOldFactory = await client.readContract({ address: R_OLD, abi: factoryAbi, functionName: 'factory' }); } catch (e) { rOldFactory = 'ERR ' + String(e).slice(0, 60); }
console.log('pool.factory:      ', poolFactory);
console.log('router0x2626.factory:', r2Factory);
console.log('router0x68b3.factory:', rOldFactory);

// liquidity in the pool?
const liq = await client.readContract({ address: POOL, abi: [{type:'function',name:'liquidity',stateMutability:'view',inputs:[],outputs:[{type:'uint128'}]}], functionName: 'liquidity' });
console.log('pool in-range liquidity:', liq.toString());

// QuoterV2 quotes — try both addresses with printed errors
const QUOTER_ABI = [{ type:'function', name:'quoteExactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},
  {name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}],
  outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksLoaded',type:'uint32'},{name:'sqrtPriceX96Start',type:'uint160'}] }];
const params = { tokenIn: USDC, tokenOut: NVDA, amountIn: 1000000n, fee: 3000n, sqrtPriceLimitX96: 0n };
const data = encodeFunctionData({ abi: QUOTER_ABI, functionName: 'quoteExactInputSingle', args: [params] });
for (const q of ['0x3d4e44Eb1374240CE5F1B871ab261CD16635f0c8', Q2]) {
  try {
    const out = await client.call({ to: q, data });
    console.log('quoter', q, '→ out raw:', BigInt(out.data.slice(2, 66)).toString(), '=', Number(BigInt(out.data.slice(2,66)))/1e8, 'NVDAc');
  } catch (e) { console.log('quoter', q, '→ ERR', String(e).slice(0, 100)); }
}
