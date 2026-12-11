import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
const POOL = '0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const client = createPublicClient({ chain: base, transport: http('https://base.drpc.org') });
const latest = await client.getBlockNumber();
const logs = await client.getLogs({
  address: NVDA,
  event: { type:'event', name:'Transfer', inputs:[{name:'from',type:'address',indexed:true},{name:'to',type:'address',indexed:true},{name:'value',type:'uint256',indexed:false}] },
  fromBlock: latest - 90n,
  toBlock: latest,
});
const poolLc = POOL.toLowerCase();
const txHashes = [...new Set(logs.filter(l => l.args.to?.toLowerCase() === poolLc || l.args.from?.toLowerCase() === poolLc).map(l => l.transactionHash))];
console.log('pool-touching txs:', txHashes.length);
const seen = new Map();
for (const h of txHashes.slice(0, 6)) {
  const tx = await client.getTransaction({ hash: h });
  const to = tx.to ?? 'none';
  const sel = tx.input.slice(0, 10);
  seen.set(to, (seen.get(to) || 0) + 1);
  console.log(`${h.slice(0,20)}… to=${to} selector=${sel}`);
}
console.log('--- router candidates by usage ---');
for (const [to, n] of seen) console.log(to, '×', n);
