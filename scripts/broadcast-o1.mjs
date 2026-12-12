import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const signed = readFileSync('/tmp/o1-signed.txt', 'utf8').trim();
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://base.drpc.org') });
const hash = await client.sendRawTransaction({ serializedTransaction: signed });
console.log('broadcast:', hash);
const r = await client.waitForTransactionReceipt({ hash, timeout: 120_000 }).catch(() => null);
if (!r) { console.log('not mined within 120s — may be pending'); process.exit(2); }
console.log('status:', r.status === 'success' ? 'SUCCESS' : 'REVERTED', '| gas:', r.gasUsed.toString(), '| block:', r.blockNumber.toString());
for (const l of r.logs) if (l.address.toLowerCase() === '0xb20000000000000000000078ee7ce2fe4908108c') console.log('NVDAc Transfer log found');
process.exit(r.status === 'success' ? 0 : 1);
