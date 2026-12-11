import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const POOL = '0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC';
const client = createPublicClient({ chain: base, transport: http('https://base.drpc.org') });
const latest = await client.getBlockNumber();
const logs = await client.getLogs({
  address: NVDA,
  event: { type:'event', name:'Transfer', inputs:[{name:'from',type:'address',indexed:true},{name:'to',type:'address',indexed:true},{name:'value',type:'uint256',indexed:false}] },
  fromBlock: latest - 90n, toBlock: latest,
});
const poolLc = POOL.toLowerCase();
const target = logs.find(l => l.args.to?.toLowerCase() === poolLc);
if (!target) { console.log('no pool tx in range'); process.exit(0); }
const tx = await client.getTransaction({ hash: target.transactionHash });
console.log('tx to:', tx.to);
console.log('selector:', tx.input.slice(0, 10));
console.log('input length:', tx.input.length);
console.log('input head 560 chars:');
console.log(tx.input.slice(0, 570));
