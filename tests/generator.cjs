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


// Extend the simulated DOM for the offline practical workflows and execute their complete initializer.
const created = [];
function extendedElement(value = '') {
  const node = element(value);
  node.tagName = 'DIV'; node.dataset = {}; node.style = {}; node.children = node.items;
  node.append = (...items) => { node.items.push(...items); node.children = node.items; };
  node.replaceChildren = (...items) => { node.items = items; node.children = node.items; };
  node.insertAdjacentElement = (_position,child) => { created.push(child); };
  node.closest = () => ({childNodes:[{textContent:node.id || 'value'}]});
  node.dispatchEvent = () => {};
  node.click = () => {};
  return node;
}
for (const field of Object.values(fields)) {
  field.dataset = {}; field.style = {}; field.children = field.items;
  field.append = (...items) => {field.items.push(...items);field.children = field.items;};
  field.replaceChildren = (...items) => {field.items = items;field.children = field.items;};
  field.insertAdjacentElement = (_position,child) => created.push(child);
  field.closest = () => ({childNodes:[{textContent:field.id}]});
  field.dispatchEvent = () => {};
}
for (const match of html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
  if (/\bchecked\b/.test(match[2])) fields[match[3]].checked = true;
  if (/\bdata-named\b/.test(match[2])) fields[match[3]].dataset.named = '';
}
const tabContainer = extendedElement();
context.document.createElement = tag => {const node=extendedElement();node.tagName=tag.toUpperCase();created.push(node);return node;};
const oldGet = context.document.getElementById;
context.document.getElementById = id => fields[id] || created.find(node=>node.id===id) || oldGet(id);
context.document.querySelector = selector => selector === '.tabs' ? tabContainer : null;
context.document.querySelectorAll = selector => selector === '.namedMenu' ? created.filter(node=>node.className==='namedMenu') : selector === '[data-named]' ? Object.values(fields).filter(node=>Object.hasOwn(node.dataset,'named')) : [];
context.Event = function(type,options) {this.type=type;Object.assign(this,options);};
context.confirm = () => true;
context.setTimeout = () => {};
context.navigator = {clipboard:{writeText:async()=>{}}};
// Restore a valid policy after the original validation tests.
Object.assign(fields.src,{value:'192.168.50.128/26'}); fields.dst.value='10.1.1.1';fields.proto.value='udp';fields.action.value='permit';fields.sp.value='68';fields.dp.value='67';fields.acl.value='CAMPUS_IN';fields.iface.value='';
vm.runInContext("ruleRows.splice(1); render();",context);
const extension = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][1][1];
vm.runInContext(extension,context);
// Run an expression in the app context and copy its result out for strict assertions.
const app = code => JSON.parse(JSON.stringify(vm.runInContext(code,context)));
const run = code => vm.runInContext(code,context);
const packet = {src:'192.168.50.130',dst:'10.1.1.1',proto:'udp',sp:'68',dp:'67'};
const decision = (rules,p=packet) => app('evaluatePacket('+JSON.stringify(rules)+','+JSON.stringify(p)+')');
const renewal = [{action:'permit',proto:'udp',src:'192.168.50.128/26',dst:'10.1.1.1',sp:'68',dp:'67'}];
assert.equal(decision(renewal).action,'PERMIT');assert.equal(decision(renewal).rule,1);
assert.equal(decision(renewal,{...packet,src:'0.0.0.0',dst:'255.255.255.255'}).rule,null);
const discover = {action:'permit',proto:'udp',src:'0.0.0.0',dst:'255.255.255.255',sp:'68',dp:'67'};
assert.equal(decision([...renewal,discover],{...packet,src:'0.0.0.0',dst:'255.255.255.255'}).rule,2);
const networkRule = {action:'permit',proto:'ip',src:'203.0.113.40/29',dst:'any',sp:'invalid ignored',dp:'invalid ignored'};
for (const src of ['203.0.113.45','203.0.113.46']) for(const proto of ['tcp','udp','icmp']) assert.equal(decision([networkRule],{...packet,src,proto}).action,'PERMIT');
assert.equal(decision([{...networkRule,src:'203.0.113.46'}],{...packet,src:'203.0.113.45'}).action,'DENY');
const broadDeny = {...networkRule,action:'deny',src:'any'};
assert.equal(decision([networkRule,broadDeny],{...packet,src:'203.0.113.45'}).action,'PERMIT');
assert.equal(decision([broadDeny,networkRule],{...packet,src:'203.0.113.45'}).action,'DENY');
assert.equal(decision([broadDeny,networkRule],{...packet,src:'203.0.113.45'}).rule,1);
assert.equal(decision([{...networkRule,src:'198.51.100.0/24'},networkRule],{...packet,src:'203.0.113.45'}).trace.length,2);
assert.match(decision([{...networkRule,src:'198.51.100.0/24'},networkRule],{...packet,src:'203.0.113.45'}).trace[0],/source address/);
const ranged={...renewal[0],sp:'60-70',dp:'67-68'};
assert.equal(decision([ranged]).action,'PERMIT');assert.equal(decision([ranged],{...packet,sp:'71'}).action,'DENY');
assert.equal(decision([{...networkRule,proto:'icmp',src:'any'}],{...packet,proto:'icmp',sp:'bad',dp:'bad'}).action,'PERMIT');
for(const bad of [{src:'any'},{dst:'10.1.1.1/24'},{sp:''},{dp:'67-68'},{dp:'65536'},{src:'256.0.0.1'},{proto:'ip'}]) assert.throws(()=>decision(renewal,{...packet,...bad}));
assert.throws(()=>decision([{...renewal[0],src:''}]));assert.throws(()=>decision([{...renewal[0],dp:'65536'}]));
fields.packetPreset.value='discover';fields.packetPreset.listeners.change();assert.equal(fields.packetSrc.value,'0.0.0.0');assert.equal(fields.packetDst.value,'255.255.255.255');assert.match(fields.packetResult.textContent,/Implicit deny/);
fields.packetPreset.value='renew';fields.packetPreset.listeners.change();assert.match(fields.packetResult.textContent,/PERMIT.*Rule 1/);
fields.packetPreset.value='relay';fields.packetPreset.listeners.change();assert.equal(fields.packetSp.value,'67');assert.equal(fields.packetDp.value,'67');
fields.packetPreset.value='reply';fields.packetPreset.listeners.change();assert.equal(fields.packetSrc.value,'10.1.1.1');assert.equal(fields.packetSp.value,'67');assert.equal(fields.packetDp.value,'67');
for(const preset of ['http','https','dns','ssh','icmp']){fields.packetPreset.value=preset;fields.packetPreset.listeners.change();assert.doesNotMatch(fields.packetResult.textContent,/Cannot test/);}
console.log('Packet acceptance cases, presets, protocol semantics, port ranges, first-match order, traces and invalid-input checks passed.');

run('loadPracticalExample()');
assert.deepEqual(app('topologyErrors()'),[]);
assert.match(fields.topologyIssues.innerHTML,/No addressing conflicts/);
assert.ok(app('namedValues().some(row=>row.label.includes("VLAN 10") && row.value==="192.168.10.192/26")'));
const data=app('topology');
const errors = modified => app('topologyErrors('+JSON.stringify(modified)+')');
const copyData = () => JSON.parse(JSON.stringify(data));
let bad=copyData();bad.interfaces.push({...bad.interfaces[0],name:'FastEthernet0/3-6'});assert.match(errors(bad).join(' '),/Duplicate interface assignment/);
bad=copyData();bad.interfaces[3].ip='192.168.11.254';assert.match(errors(bad).join(' '),/outside/);
for(const key of ['gateway','start','end'])for(const ip of ['192.168.10.192','192.168.10.255']) {bad=copyData();bad.subnets[0][key]=ip;assert.ok(errors(bad).length);}
bad=copyData();bad.interfaces[1].security='yes';assert.match(errors(bad).join(' '),/client-port security profile/);
bad=copyData();bad.interfaces[2].ip='10.0.0.1';bad.interfaces[2].subnet='Transit';assert.match(errors(bad).join(' '),/Duplicate interface IP/);
bad=copyData();bad.subnets.push({...bad.subnets[1],name:'Duplicate transit'});assert.match(errors(bad).join(' '),/Overlapping subnet/);
assert.deepEqual(app("expandPorts('Gi0/1,Fa0/2-4')"),['gi0/1','fa0/2','fa0/3','fa0/4']);
assert.throws(()=>run("expandPorts('Fa0/4-1')"));assert.throws(()=>run("parseVlans('10,,20')"));
// Replacement confirmation must protect populated data.
context.confirm=()=>false;run("topology.devices[0].name='KEEP';loadPracticalExample()");assert.equal(app('topology.devices[0].name'),'KEEP');
context.confirm=()=>true;run('loadPracticalExample()');
console.log('Topology subnet bounds, transit endpoints, overlapping ports, duplicate addresses, named values and replacement confirmation checks passed.');

const baseOptions={accessDevice:'ASW1',mlsDevice:'DSW1',dhcpDevice:'R1',dhcpServer:'10.1.1.1',violation:'restrict',dhcpRate:'',portsecurity:false,sticky:false,snooping:false,portfast:false,bpdu:false,unused:false,dhcp:true,ipsg:false,dai:false};
const switchBuild = (options=baseOptions,topo=data) => app('buildSwitchPlan('+JSON.stringify(options)+','+JSON.stringify(topo)+')');
let plan=switchBuild();
assert.equal(plan.blocks.length,3);assert.equal(plan.warnings.length,0);
assert.match(plan.blocks[1].text,/ip routing/);assert.match(plan.blocks[1].text,/ip helper-address 10.1.1.1/);
assert.match(plan.blocks[2].text,/ip dhcp excluded-address 192.168.10.254/);
assert.match(plan.blocks[2].text,/ip dhcp excluded-address 192.168.10.193/);
assert.match(plan.blocks[2].text,/network 192.168.10.192 255.255.255.192/);
assert.match(plan.blocks[2].text,/default-router 192.168.10.254/);
assert.ok(plan.checks.some(c=>c[0]==='Fresh client'));assert.ok(plan.checks.some(c=>c[0]==='Renewing client'));
assert.throws(()=>switchBuild({...baseOptions,snooping:true}),/answer which interfaces/);
const trusted=copyData();trusted.interfaces.filter(p=>p.mode==='trunk').forEach(p=>p.trust='yes');
const defended={...baseOptions,snooping:true,portsecurity:true,sticky:true,dhcpRate:'15',portfast:true,bpdu:true,unused:true};
plan=switchBuild(defended,trusted);assert.equal((plan.blocks[0].text.match(/ip dhcp snooping trust/g)||[]).length,1);
assert.match(plan.blocks[0].text,/ip dhcp snooping limit rate 15/);assert.match(plan.blocks[0].text,/switchport port-security maximum 1/);assert.match(plan.blocks[0].text,/mac-address sticky/);assert.match(plan.blocks[0].text,/spanning-tree bpduguard enable/);
assert.match(plan.checks.find(c=>c[1].includes('show port-security'))[2],/Security Violation Count/);
assert.doesNotMatch(plan.blocks[0].text,/^\s+shutdown$/m);
const multipleTrust=JSON.parse(JSON.stringify(trusted));multipleTrust.interfaces.push({...multipleTrust.interfaces[1],name:'Gi0/2'});
assert.equal((switchBuild(defended,multipleTrust).blocks[0].text.match(/ip dhcp snooping trust/g)||[]).length,2);
const unusedData=JSON.parse(JSON.stringify(trusted));unusedData.interfaces.push({...unusedData.interfaces[0],name:'Fa0/5-8',mode:'unused',security:'no'});
assert.match(switchBuild(defended,unusedData).blocks[0].text,/interface range Fa0\/5-8\n shutdown/);
assert.throws(()=>switchBuild({...baseOptions,sticky:true}),/Enable port security/);
assert.throws(()=>switchBuild({...baseOptions,dhcpRate:'10'}),/Enable DHCP snooping/);
assert.throws(()=>switchBuild({...baseOptions,bpdu:true}),/PortFast/);
assert.throws(()=>switchBuild({...defended,ipsg:true},trusted),/Review and enter static/);
fields.bindingReviewed.checked=true;
plan=switchBuild({...defended,ipsg:true,dai:true},trusted);
assert.match(plan.blocks[0].text,/ip source binding 0011.2233.4455 vlan 10 192.168.10.193 interface Fa0\/1/);
assert.match(plan.blocks[0].text,/ip verify source/);assert.match(plan.blocks[0].text,/ip arp inspection vlan 10/);assert.match(plan.blocks[0].text,/permit ip host 192.168.10.193 mac host 0011.2233.4455/);
const missingStatic=JSON.parse(JSON.stringify(trusted));missingStatic.hosts[1].mac='';assert.throws(()=>switchBuild({...defended,ipsg:true},missingStatic),/Static host/);
fields.relayConfirmed.checked=false;run('generateRelayAcl()');assert.match(fields.relayStatus.textContent,/Confirm/);
fields.relayConfirmed.checked=true;run('generateRelayAcl()');assert.match(app('relayPlan.blocks[0].text'),/host 192.168.10.254 eq 67 host 10.1.1.1 eq 67/);assert.match(app('relayPlan.blocks[1].text'),/host 10.1.1.1 eq 67 host 192.168.10.254 eq 67/);
fields.relayPlatform.value='asa';run('generateRelayAcl()');assert.match(app('relayPlan.blocks[0].text'),/^access-list DHCP_TO_SERVER extended/);
console.log('Switch roles, VLANs, helper, DHCP reservations, snooping trust gates, multiple uplinks, port defences and static binding controls passed.');

assert.equal(app("staticRoute({device:'R1',platform:'ios',prefix:'192.168.10.192/26',next:'10.0.0.1',iface:''})"),'ip route 192.168.10.192 255.255.255.192 10.0.0.1');
assert.equal(app("staticRoute({device:'FW1',platform:'asa',prefix:'0.0.0.0/0',next:'10.0.0.1',iface:'inside'})"),'route inside 0.0.0.0 0.0.0.0 10.0.0.1');
assert.throws(()=>run("staticRoute({device:'FW1',platform:'asa',prefix:'10.0.0.0/24',next:'10.0.0.1',iface:''})"));
assert.throws(()=>run("staticRoute({device:'R1',platform:'ios',prefix:'10.0.0.1/24',next:'10.0.0.2',iface:''})"));
assert.match(app("traceRoutePath('192.168.10.194','10.1.1.1',topology,routeEntries)"),/DSW1 → 10.0.0.2 → R1/);
assert.match(app("traceRoutePath('10.1.1.1','192.168.10.194',topology,routeEntries)"),/R1 → 10.0.0.1 → DSW1/);
assert.match(app("traceRoutePath('192.168.10.194','10.1.1.1',topology,[])"),/Missing hop: DSW1 has no entered route/);
const noLink=copyData();noLink.links=[];assert.match(app('traceRoutePath("192.168.10.194","10.1.1.1",'+JSON.stringify(noLink)+',routeEntries)'),/Missing hop: explicit link/);
const management={ssh:true,device:'DSW1',admin:'192.168.10.193',target:'192.168.10.254',domain:'lab.example',vtyLast:'15',filter:true,filterDevice:'DSW1',filterPlatform:'ios',filterInterface:'Vlan10',filterSource:'192.168.10.192/26',discover:true};
const routingBuild = options => app('buildRoutingPlan(routeEntries,'+JSON.stringify(options)+',topology)');
plan=routingBuild(management);assert.match(plan.blocks[2].text,/permit host 192.168.10.193/);assert.match(plan.blocks[2].text,/transport input ssh/);assert.match(plan.blocks[2].text,/<ADMIN_SECRET>/);assert.match(plan.blocks[3].text,/permit ip 192.168.10.192 0.0.0.63 any/);
assert.match(routingBuild({...management,filterDevice:'FW1',filterPlatform:'asa',filterInterface:'inside'}).blocks[3].text,/extended permit ip 192.168.10.192 255.255.255.192 any/);
assert.throws(()=>routingBuild({...management,admin:'any'}),/restricted/);assert.throws(()=>routingBuild({...management,filterSource:'0.0.0.0/0'}),/restricted/);
assert.ok(plan.checks.some(c=>c[0]==='Authorised admin'));assert.ok(plan.checks.some(c=>c[0]==='Unauthorised host'));assert.ok(plan.checks.some(c=>c[0]==='Source-address paired test'));
run("selectTool('verificationTab')");assert.equal(fields.verificationPanel.hidden,false);assert.equal(fields.aclPanel.hidden,true);
assert.ok(fields.verificationRows.items.length>=10);assert.match(fields.verificationStatus.textContent,/checks for/);
assert.doesNotMatch(html,/<(?:script|link|img)\b[^>]*(?:src|href)=["']https?:/i);
assert.match(html,/color-scheme:light/);assert.match(html,/\.tabs\s*\{[^}]*flex-wrap:wrap/);
console.log('IOS/ASA routes, forward/return paths, missing hops, SSH restrictions, source-filter masks, verification pairs and offline asset checks passed.');

// Reject inconsistent VLAN/subnet assignments and filtering on known Layer 2 uplinks.
bad=copyData();bad.interfaces[0].subnet='Server LAN';assert.match(errors(bad).join(' '),/must match/);
bad=copyData();bad.interfaces[0].mode='invalid';assert.match(errors(bad).join(' '),/valid Assignment/);
assert.throws(()=>routingBuild({...management,filterInterface:'Gi0/1'}),/routed ingress/);
console.log('Assignment consistency and routed-ingress validation passed.');

// Exercise settings through their normal event handlers, including the cross-tab switch/checklist update.
run("loadPracticalExample();topology.interfaces.filter(p=>p.mode==='trunk').forEach(p=>p.trust='yes')");
for(const id of ['enableSnooping','enablePortSecurity','enableSticky','enablePortfast','enableBpdu','enableIpsg','enableDai','bindingReviewed','enableSsh','enableSourceFilter'])fields[id].checked=true;
fields.dhcpRate.value='15';fields.switchSource.value='auto';fields.relayPlatform.value='ios';
fields.routingPanel.listeners.change();
assert.match(fields.switchStatus.textContent,/Configuration ready/);
assert.match(app('switchPlan.blocks[0].text'),/ip source binding/);
assert.match(app('switchPlan.blocks[0].text'),/ip arp inspection filter STATIC_ARP_10 vlan 10/);
assert.ok(app('routingPlan.checks.some(c=>c[0]==="Unauthorised host")'));
assert.match(fields.verificationStatus.textContent,/checks for the current/);
assert.ok(fields.verificationRows.items.length>15);
// Independent manual mode still excludes known static hosts, and rejects partially trusted endpoint ranges.
fields.switchSource.value='manual';fields.manualTrustReviewed.checked=true;fields.manualTrustAccess.value='Gi0/1';fields.manualTrustMls.value='Gi0/1';
const manual=app('standaloneTopology(switchOptions())');assert.ok(manual.hosts.some(h=>h.ip==='192.168.10.193'));
assert.match(app('buildSwitchPlan(switchOptions(),standaloneTopology(switchOptions())).blocks[2].text'),/excluded-address 192.168.10.193/);
fields.manualTrustAccess.value='Fa0/2';assert.throws(()=>run('standaloneTopology(switchOptions())'),/Split trusted/);
assert.throws(()=>routingBuild({...management,filterPlatform:'asa'}),/does not match/);
assert.ok(app('namedValues(true).every(row=>!row.value.includes("/"))'));
console.log('Cross-tab feature handlers, static ARP VLAN scope, manual independence and static reservations passed.');
