const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'toolkit.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const fields = {};
const element = (value = '') => ({
  value, listeners:{}, items:[],
  attributes:{},
  setAttribute(name,value) { this.attributes[name] = value; },
  focus() { this.focused = true; },
  addEventListener(type, callback) { this.listeners[type] = callback; },
  replaceChildren(...items) { this.items = items; },
  append(item) { this.items.push(item); },
  add(item) { this.items.push(item); }
});
for (const match of html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
  const [,tag,attributes,id] = match;
  const value = attributes.match(/\bvalue="([^"]*)"/)?.[1] ?? '';
  fields[id] = element(value);
  fields[id].id = id;
  if (tag === 'select') {
    const content = html.slice(match.index + match[0].length).split('</select>')[0];
    const first = content.match(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/);
    fields[id].value = first ? first[1] ?? first[2] : '';
  }
}
const ports = [{},{}];
// Model row cloning and removal while retaining independent fields and listeners.
const rowFieldIds = ['action','proto','src','dst','sp','dp','spPick','dpPick','services','ruleLabel','removeRule','ruleDescription'];
function attachRowMethods(row, children, rowPorts) {
  row.querySelector = selector => Object.values(children).find(field => '#' + field.id === selector);
  row.querySelectorAll = selector => selector === '.ports' ? rowPorts : [];
  row.remove = () => {
    fields.ruleRows.items = fields.ruleRows.items.filter(item => item !== row);
  };
  row.cloneNode = () => {
    const copies = Object.fromEntries(Object.entries(children).map(([id,field]) => {
      const copy = element(field.value);
      copy.id = field.id;
      return [id,copy];
    }));
    return attachRowMethods(element(),copies,[{},{}]);
  };
  return row;
}
attachRowMethods(fields.ruleRow,Object.fromEntries(rowFieldIds.map(id => [id,fields[id]])),ports);
fields.ruleRows.items = [fields.ruleRow];
const context = vm.createContext({
  document:{getElementById:id => {
    assert.ok(fields[id], 'Missing DOM element: ' + id);
    return fields[id];
  }, querySelectorAll:selector => selector === '.ports' ? ports : [], addEventListener() {}},
  Option:function(label,value) { this.label = label; this.value = value; }
});
// Execute the complete script, including listeners and initial page rendering.
vm.runInContext(script,context);
assert.equal(fields.output.value,'access-list CAMPUS_IN extended permit tcp any host 203.0.113.10 eq 80');
assert.equal(fields.copy.disabled,false);
assert.equal(fields.ruleDescription.value,'When this entry is the first match, allow TCP traffic from any IPv4 address using any source port to host 203.0.113.10 on destination port 80 (HTTP).');
assert.match(html,/<textarea id="ruleDescription"[^>]*readonly/);
assert.match(html,/<section id="manual">/);
assert.doesNotMatch(html,/Plain English|id="(?:mode|english|policy|relay|relayRow)"|parsePolicy|parseSinglePolicy|naturalServices|lookupService/);

fields.acl.value = 'TEST'; fields.src.value = '192.168.10.0/24';
fields.dst.value = '10.1.1.1'; fields.dp.value = '443'; fields.iface.value = 'outside';
vm.runInContext('render()',context);
assert.equal(fields.output.value,'access-list TEST extended permit tcp 192.168.10.0 255.255.255.0 host 10.1.1.1 eq 443\naccess-group TEST in interface outside');
assert.match(fields.ruleDescription.value,/from subnet 192\.168\.10\.0\/24 using any source port to host 10\.1\.1\.1 on destination port 443 \(HTTPS\)/);
fields.platform.value = 'ios'; fields.iface.value = 'Gi0/0/0'; fields.direction.value = 'out';
vm.runInContext('render()',context);
assert.equal(fields.output.value,'ip access-list extended TEST\n permit tcp 192.168.10.0 0.0.0.255 host 10.1.1.1 eq 443\nexit\ninterface Gi0/0/0\n ip access-group TEST out\nexit');
fields.iface.value = ''; fields.action.value = 'deny'; fields.proto.value = 'udp';
fields.sp.value = '67'; fields.dp.value = '8000-8100';
vm.runInContext('render()',context);
assert.match(fields.output.value,/deny udp 192\.168\.10\.0 0\.0\.0\.255 eq 67 host 10\.1\.1\.1 range 8000 8100/);
assert.doesNotMatch(fields.output.value,/interface/);
assert.match(fields.ruleDescription.value,/block UDP traffic/);
assert.match(fields.ruleDescription.value,/source port 67 \(DHCP server \/ relay\)/);
assert.match(fields.ruleDescription.value,/destination ports 8000 through 8100/);
for (const proto of ['icmp','ip']) {
  fields.proto.value = proto;
  vm.runInContext('render()',context);
  assert.match(fields.output.value,new RegExp('deny '+proto+' '));
  assert.doesNotMatch(fields.output.value,/eq |range /);
  assert.ok(ports.every(item => item.hidden));
  assert.doesNotMatch(fields.ruleDescription.value,/port/);
  assert.match(fields.ruleDescription.value,proto === 'ip' ? /IPv4 traffic \(all IP protocols\)/ : /ICMP traffic/);
}
fields.proto.value = 'tcp'; fields.sp.value = ''; fields.dp.value = '';
vm.runInContext('render()',context);
assert.doesNotMatch(fields.output.value,/eq |range /);
assert.ok(ports.every(item => !item.hidden));
fields.dpPick.value = '443';
fields.dpPick.listeners.change({target:fields.dpPick});
assert.equal(fields.dp.value,'443');
assert.match(fields.output.value,/eq 443/);
fields.dpPick.value = 'any';
fields.dpPick.listeners.change({target:fields.dpPick});
assert.equal(fields.dp.value,'');

for (const [id,value] of [
  ['src','192.168.10.1/24'], ['dst','999.1.1.1'], ['dp','65536'],
  ['dp','8100-8000'], ['acl','bad name'], ['iface','bad interface']
]) {
  const previous = fields[id].value;
  fields[id].value = value;
  vm.runInContext('render()',context);
  assert.equal(fields.output.value,'',id + ': ' + value);
  assert.equal(fields.copy.disabled,true);
  assert.ok(fields.summary.textContent);
  fields[id].value = previous;
}
vm.runInContext('render()',context);
assert.equal(fields.copy.disabled,false);
console.log('Manual form initialization, ASA/IOS output, ports, and validation checks passed.');

// Add independent entries, preserve order, and attach the complete ACL once.
fields.platform.value = 'asa'; fields.iface.value = 'outside'; fields.direction.value = 'in';
fields.action.value = 'permit'; fields.src.value = 'any'; fields.dst.value = '203.0.113.10';
fields.proto.value = 'tcp'; fields.sp.value = ''; fields.dp.value = '80';
fields.addRule.listeners.click();
const second = fields.ruleRows.items[1];
const secondField = id => second.querySelector('#' + id + '-2');
assert.equal(secondField('action').focused,true);
assert.equal(secondField('src').value,'any');
assert.equal(secondField('dst').value,'any');
assert.equal(secondField('dp').value,'');
assert.equal(secondField('sp').attributes.list,'services-2');
secondField('action').value = 'deny'; secondField('proto').value = 'udp';
secondField('proto').listeners.change();
assert.ok(secondField('dpPick').items.some(item => item.value === '123'));
assert.ok(!secondField('dpPick').items.some(item => item.value === '22'));
secondField('dpPick').value = '53';
secondField('dpPick').listeners.change({target:secondField('dpPick')});
assert.equal(fields.dp.value,'80');
assert.match(secondField('ruleDescription').value,/block UDP traffic from any IPv4 address using any source port to any IPv4 address on destination port 53 \(DNS\)/);
assert.match(fields.ruleDescription.value,/allow TCP traffic/);
assert.equal(fields.output.value,'access-list TEST extended permit tcp any host 203.0.113.10 eq 80\naccess-list TEST extended deny udp any any eq 53\naccess-group TEST in interface outside');
fields.platform.value = 'ios'; fields.iface.value = 'Gi0/0/0';
vm.runInContext('render()',context);
assert.equal(fields.output.value,'ip access-list extended TEST\n permit tcp any host 203.0.113.10 eq 80\n deny udp any any eq 53\nexit\ninterface Gi0/0/0\n ip access-group TEST in\nexit');
secondField('dst').value = 'invalid';
vm.runInContext('render()',context);
assert.equal(fields.output.value,'');
assert.equal(fields.copy.disabled,true);
assert.match(fields.summary.textContent,/Rule 2: Invalid address/);
assert.match(secondField('ruleDescription').value,/^Cannot describe this rule\. Rule 2: Invalid address/);
secondField('dst').value = 'any'; secondField('proto').value = 'icmp';
secondField('dp').value = 'invalid';
vm.runInContext('render()',context);
assert.match(fields.output.value,/deny icmp any any/);
assert.ok(second.querySelectorAll('.ports').every(item => item.hidden));
assert.ok(ports.every(item => !item.hidden));
assert.match(secondField('ruleDescription').value,/block ICMP traffic/);
assert.doesNotMatch(secondField('ruleDescription').value,/port|Cannot describe/);
fields.addRule.listeners.click();
const third = fields.ruleRows.items[2];
assert.equal(third.querySelector('#ruleLabel-3').textContent,'Rule 3');
// An invalid earlier row must not leave later descriptions stale.
fields.src.value = 'invalid';
third.querySelector('#proto-3').value = 'ip';
third.querySelector('#dst-3').value = '0.0.0.0/0';
vm.runInContext('render()',context);
assert.match(fields.ruleDescription.value,/Cannot describe/);
assert.match(third.querySelector('#ruleDescription-3').value,/allow IPv4 traffic \(all IP protocols\) from any IPv4 address to any IPv4 address/);
fields.src.value = 'any';
secondField('removeRule').listeners.click();
assert.equal(fields.ruleRows.items.length,2);
assert.equal(third.querySelector('#ruleLabel-3').textContent,'Rule 2');
assert.equal(third.querySelector('#removeRule-3').attributes['aria-label'],'Remove rule 2');
assert.doesNotMatch(fields.output.value,/deny icmp/);
third.querySelector('#removeRule-3').listeners.click();
assert.equal(fields.ruleRows.items.length,1);
assert.equal(fields.removeRule.disabled,true);
fields.removeRule.listeners.click();
assert.equal(fields.ruleRows.items.length,1);
assert.equal(fields.copy.disabled,false);
console.log('Multiple rules, row-specific services and validation, ordering, and removal checks passed.');

const savedRuleValues = Object.fromEntries(['src','dst','sp','dp'].map(id => [id,fields[id].value]));
fields.src.value = '10.0.0.1/32'; fields.dst.value = '0.0.0.0/0';
fields.sp.value = '0'; fields.dp.value = '65000';
vm.runInContext('render()',context);
assert.match(fields.ruleDescription.value,/from host 10\.0\.0\.1 using source port 0 to any IPv4 address on destination port 65000\./);
Object.entries(savedRuleValues).forEach(([id,value]) => fields[id].value = value);
vm.runInContext('render()',context);
console.log('Rule descriptions, service hints, address and port edge cases, and invalid-row refresh checks passed.');

const subnet = (ip,mask) => JSON.parse(JSON.stringify(vm.runInContext(
  `calculateSubnet(${JSON.stringify(ip)},${JSON.stringify(mask)})`,context)));
assert.deepEqual(subnet('192.168.10.193','26'),{
  network:3232238272,last:3232238335,prefix:26,total:64,
  firstUsable:3232238273,lastUsable:3232238334,usable:62,mask:4294967232,wildcard:63
});
assert.deepEqual(subnet('192.168.10.193','/26'),subnet('192.168.10.193','255.255.255.192'));
for (let prefix = 0; prefix <= 32; prefix++) {
  const result = subnet('255.255.255.255',String(prefix));
  assert.equal(result.total,2**(32-prefix));
  assert.equal(result.last,4294967295);
  assert.equal(result.network,result.last-result.total+1);
  assert.equal(result.usable,prefix >= 31 ? result.total : result.total-2);
  assert.equal(result.mask+result.wildcard,4294967295);
}
assert.equal(subnet('0.0.0.0','0').firstUsable,1);
assert.equal(subnet('10.0.0.1','31').usable,2);
assert.equal(subnet('10.0.0.1','32').firstUsable,subnet('10.0.0.1','32').lastUsable);
assert.equal(subnet('10.0.0.1','255.255.255.255').prefix,32);
assert.equal(subnet('10.0.0.1','0.0.0.0').prefix,0);
for (const [ip,mask] of [
  ['999.1.1.1','24'],['1.2.3','24'],['','24'],['1.2.3.4/24','24'],
  ['1.2.3.4','33'],['1.2.3.4','-1'],['1.2.3.4','24.5'],['1.2.3.4',''],
  ['1.2.3.4','255.0.255.0'],['1.2.3.4','255.255.255.256']
]) assert.throws(() => subnet(ip,mask),undefined,ip+' '+mask);
assert.equal(fields.networkAddress.textContent,'192.168.10.192');
assert.equal(fields.firstUsable.textContent,'192.168.10.193');
assert.equal(fields.lastUsable.textContent,'192.168.10.254');
assert.equal(fields.broadcastAddress.textContent,'192.168.10.255');
assert.equal(fields.usableHosts.textContent,'62');
const savedOutput = fields.output.value;
fields.subnetTab.listeners.click();
assert.equal(fields.aclPanel.hidden,true);
assert.equal(fields.subnetPanel.hidden,false);
assert.equal(fields.subnetTab.attributes['aria-selected'],'true');
assert.equal(fields.aclTab.tabIndex,-1);
fields.subnetMask.value = '31'; fields.subnetMask.listeners.input();
assert.equal(fields.broadcastAddress.textContent,'Not applicable');
assert.equal(fields.usableHosts.textContent,'2');
fields.subnetMask.value = '32'; fields.subnetMask.listeners.input();
assert.equal(fields.usableHosts.textContent,'1');
fields.subnetIp.value = 'invalid'; fields.subnetIp.listeners.input();
assert.equal(fields.subnetResults.hidden,true);
assert.equal(fields.networkAddress.textContent,'');
fields.subnetIp.value = '10.0.0.1'; fields.subnetIp.listeners.input();
assert.equal(fields.subnetResults.hidden,false);
assert.equal(fields.networkAddress.textContent,'10.0.0.1');
fields.subnetTab.listeners.keydown({key:'ArrowLeft',preventDefault(){}});
assert.equal(fields.aclPanel.hidden,false);
assert.equal(fields.subnetPanel.hidden,true);
assert.equal(fields.aclTab.focused,true);
assert.equal(fields.output.value,savedOutput);
console.log('Subnet arithmetic, edge cases, validation, and tab navigation checks passed.');
