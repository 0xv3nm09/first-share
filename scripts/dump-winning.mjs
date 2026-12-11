import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
const client = createPublicClient({ chain: base, transport: http('https://base.drpc.org') });
for (const h of ['0x154966a429af4b2503', '0x1de3c46d0d439fd118']) {
  try {
    const logs = await client.getBlockNumber().then(async (latest) => {
      // find full hash by prefix via recent logs again is heavy; instead fetch tx by prefix is impossible — handled below
      return latest;
    });
  } catch {}
}
// direct: use the two full hashes we captured earlier via drpc scan
for (const h of ['0x154966a429af4b2503', '0x1de3c46d0d439fd118']) {
  try {
    const tx = await client.getTransaction({ hash: h });
    console.log('resolved', h, '→', tx.to, tx.input.slice(0, 10));
  } catch (e) {
    console.log(h, 'not a full hash — needs full form');
  }
}
