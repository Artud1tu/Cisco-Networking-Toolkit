# Practical toolkit acceptance results

Checked on 2026-12-01 (Asia/Singapore).

## Requested acceptance cases

| Case | Result and evidence |
| --- | --- |
| UDP renewal from 192.168.50.130, source 68, to 10.1.1.1, destination 67, matching 192.168.50.128/26 | PASS in regression and Chrome UI. First match is permit Rule 1. Initial Discover reaches implicit deny. Regression also adds the broadcast permit and confirms Discover matches its second row. |
| Permit IP from 203.0.113.40/29; both .45 and .46 match; host .46 excludes .45 | PASS in regression and Chrome with DevTools networking set to Offline. TCP/UDP/ICMP semantics also covered in regression. |
| Move broad deny above specific permit | PASS in regression and offline Chrome UI. Move up changed displayed order and CLI; tester changed immediately from PERMIT Rule 1 to DENY Rule 1. |
| 192.168.10.192/26 addressing and DHCP gateway reservation | PASS in regression and offline Chrome UI. Network .192, broadcast .255, usable .193–.254, wildcard 0.0.0.63, mask 255.255.255.192. Generated IOS pool excludes .254 and the example's static admin .193. |
| Local-file offline distribution and original/new tools | PASS for Chrome local file reload with DevTools Throttling = Offline, followed by smoke checks across all six tabs. Original service selector populated HTTP port 80; ordered CLI, subnet results, practical example, DHCP configuration, route paths and verification checklist remained functional. All required styles/scripts are embedded; no remote asset loads exist. |

## Regression coverage

Run with Node.js from the repository root:

~~~text
node tests/generator.cjs
~~~

Node was not on the shell PATH in the editing environment. The same test file was executed with the bundled JavaScript runtime's Node VM and built-in modules. All ten test groups passed after the final code changes:

1. Original initialization, ASA/IOS generation, ports and input validation.
2. Multiple independent rule rows, services, ordering and removal.
3. Rule descriptions, service hints and address/port edge cases.
4. Subnet arithmetic for /0–/32, invalid inputs and original tab navigation.
5. Packet presets, first-match semantics, traces, protocol behaviour and invalid packet rejection.
6. Topology bounds, shared transit endpoints, duplicate/overlapping assignments, named values and replacement confirmation.
7. Device configuration, DHCP reservations, explicit trust gates, multiple trusted uplinks, endpoint defences and static bindings.
8. IOS/ASA routes, both path directions, missing hops, restricted SSH, source-filter masks, verification pairs and embedded offline assets.
9. VLAN/subnet consistency and rejection of routed source filtering on known Layer 2 ports.
10. Cross-tab feature handlers, static ARP ACL scope by VLAN, independent manual mode and static reservations.

These checks execute both embedded scripts with a simulated DOM and additionally test policy/configuration functions. They do not emulate a Cisco forwarding plane.

## Browser observations

Chrome opened toolkit.html directly using file://, with no local server. The normal UI was used for the DHCP renewal/Discover test, /29 matching and host exclusion, rule addition and Move up, service selection, topology example loading and invalid gateway validation, standalone and shared switch output, snooping trust review, rate limits, sticky single-host security, PortFast/BPDU Guard, directional DHCP ACL confirmation, forward/return paths, missing-next-hop reporting, SSH/source-filter output, and the verification Copy button. Copy feedback was visibly confirmed.

The app was visually inspected at normal width and with DevTools narrowing the page to roughly 434px. Tabs wrapped, controls remained readable, tables scrolled horizontally, and verification/configuration outputs were visibly separate. Chrome used a dark browser interface while the app retained its explicit light colour scheme. Edge and forced browser colour overrides were not tested.

Browser automation ended when the computer-use safeguard could no longer determine the current URL reliably. No further browser calls were made. Final named-device selector and validation refinements were regression-checked afterward; a complete browser rerun of that final polish, and full IPSG/DAI UI activation, remain unverified. No Cisco configuration was deployed. DevTools Offline emulation was used only for this local test tab; OS networking was not disabled.

## Remaining device checks

- Verify commands on the chosen Packet Tracer model / IOS or ASA image, especially IPSG, DAI, snooping/rate limits, routed ports, RSA syntax and actual VTY-line range.
- Fill SSH credential placeholders and reconcile all existing ACLs, VTY access classes, interface attachments and routes before applying generated configuration.
- Capture actual DHCP legs and confirm the relay source, server return route, trusted receiving ports and any Option 82 behaviour.
- Run fresh DHCP and renewal separately; verify lease exclusions, bindings and matching ACL entries/directions.
- Perform authorised/unauthorised SSH, legitimate/unexpected source IP, valid/forged ARP, permitted HTTP/denied traffic, and second-MAC port-security tests on devices. Verify counters and violation-mode behaviour there.
- A traced connected/static IP path is not proof of Layer 2 forwarding, NAT, ASA state or end-to-end reachability.
