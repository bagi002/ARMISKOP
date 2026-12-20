import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { isLoopbackHost } from '../../../shared/game/lanAddress.js';

const VIRTUAL_INTERFACE = /^(br-|docker|veth|virbr|tun|tap|wg|tailscale|vbox|vmnet|wsl)/i;

function isPrivateIpv4(address) {
  if (!isIPv4(address)) return false;
  const [first, second] = address.split('.').map(Number);
  return first === 10 || (first === 192 && second === 168) || (first === 172 && second >= 16 && second <= 31);
}

function listLanJoinHosts(interfaces) {
  const ordered = Object.entries(interfaces).sort(([left], [right]) => Number(VIRTUAL_INTERFACE.test(left)) - Number(VIRTUAL_INTERFACE.test(right)));
  return [...new Set(ordered.flatMap(([, entries]) => (entries ?? [])
    .filter(({ internal, address }) => !internal && isPrivateIpv4(address))
    .map(({ address }) => address)))];
}

function isLocalLanRequest({ socket, hostname, headers }) {
  if (!isLoopbackHost(socket.remoteAddress) || !isLoopbackHost(hostname)) return false;
  if (!headers.origin) return true;
  try {
    return isLoopbackHost(new URL(headers.origin).hostname);
  } catch {
    return false;
  }
}

function getLanJoinInfo(request, response) {
  response.set('Cache-Control', 'no-store');
  if (!isLocalLanRequest(request)) return response.status(403).json({ message: 'Adrese su dostupne na računaru domaćina.' });
  return response.json({ data: { hosts: listLanJoinHosts(networkInterfaces()) } });
}

export { getLanJoinInfo, isLocalLanRequest, listLanJoinHosts };
