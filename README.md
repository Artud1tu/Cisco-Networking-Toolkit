# Cisco Networking Toolkit

A browser-based toolkit for generating IPv4 extended access control list (ACL) commands for Cisco ASA and Cisco IOS / IOS XE and calculating IPv4 subnets, testing packets against ordered ACLs, planning topology, and preparing switching, DHCP, routing and management configurations for an implementation practical.

The application is designed as a single, offline HTML file with embedded CSS and JavaScript. It does not require a backend, package installation, or an external AI service.

## Features

- Generate extended ACL syntax for Cisco ASA and Cisco IOS / IOS XE.
- Build rules using dedicated action, protocol, address, and port fields.
- Add, remove or move rule rows and generate multiple entries in displayed order under one ACL name.
- Read an automatically updated description of the traffic each rule permits or denies.
- Choose permit or deny actions and TCP, UDP, ICMP, or IP protocols.
- Accept `any`, individual IPv4 addresses, and CIDR network addresses.
- Convert CIDR prefixes into ASA subnet masks or IOS wildcard masks.
- Set TCP/UDP source and destination ports, including ranges and service suggestions.
- Generate optional inbound or outbound interface attachment commands.
- Validate addresses, network boundaries, ports, ACL names, and interface names before generating output.
- Copy commands to the clipboard, with a manual copy fallback when clipboard access is unavailable.
- Calculate IPv4 subnets in a separate tab, including network address, usable range, broadcast, host counts, subnet mask, and wildcard mask.

## Getting started

1. Download or clone the repository.
2. Open [toolkit.html](toolkit.html) directly in a modern browser with JavaScript enabled.
3. In the **ACL Generator** tab, select **Cisco ASA firewall** or **Cisco IOS / IOS XE**.
4. Enter an ACL name.
5. Enter the traffic details. Select **Add rule** for each additional entry. Optionally enter an interface and direction.
6. Review each **Rule description** and the generated commands, then select **Copy commands**.

Configuration updates automatically as inputs change. Invalid inputs clear the output and display a validation message.

Use the tabs to switch tools. When a tab has keyboard focus, **Left Arrow** or **Right Arrow** switches tools; **Home** selects ACL Generator and **End** selects Verification. Node.js is only needed for the regression checks, not for running the application.

## Manual rules

Select **Add rule** to append a new editable row. New rows default to `permit tcp` with `any` source and destination and blank ports. Each row has its own protocol and service suggestions. Use **Remove rule** to delete an entry; at least one row remains. **Move up** and **Move down** change the model, displayed order, CLI and packet-test result together.

Each row includes a read-only **Rule description** that updates automatically with its action, protocol, source and destination addresses, and applicable ports or ranges. Known ports include common service names, such as HTTP for TCP port 80; these names are hints rather than application detection. For example, the initial rule explains that, when it is the first matching entry, it allows TCP traffic from any IPv4 address and source port to host `203.0.113.10` on destination port `80` (HTTP). Invalid rows show a validation message in place of their description. Descriptions are explanatory text in the form and are not added to the copied Cisco commands.

Earlier matching entries take precedence. Descriptions explain individual rules. **Test this ACL** checks first-match behaviour and the earlier skipped entries for one packet; it does not inspect existing device rules or calculate end-to-end connectivity.

Entries are generated from top to bottom using the shared device and ACL name. ASA output repeats the `access-list` command for each entry; IOS / IOS XE output places all entries in one `ip access-list extended` block. Optional interface attachment commands appear once after the entries. If any row is invalid, all output is cleared and the validation message identifies the rule number. Switching tools preserves the rows, but reloading or closing the page discards them.

Select the action and protocol, then enter the source and destination addresses. For TCP or UDP, leave a port blank for any port, enter a number from `0` to `65535`, or enter an ascending range such as `8000-8100`. Service menus populate numeric port values.

Addresses must be `any`, a single IPv4 address, or a CIDR subnet. Use the network address for a subnet: `192.168.10.192/26` is valid, while `192.168.10.193/26` produces a correction message. Ports do not apply to ICMP or IP rules.

ACL names must start with a letter, contain only letters, digits, underscores, or hyphens, and be at most 64 characters long. Interface names must start with a letter and may also contain digits, underscores, periods, slashes, or hyphens. For ASA, enter the interface's `nameif` value, such as `outside`; for IOS / IOS XE, enter an interface name such as `Gi0/0/0`.

If **Copy commands** cannot access the clipboard, the tool selects the output for manual copying with **Ctrl+C** or **Command+C**.

## Subnet calculator

Select the **Subnet Calculator** tab. Enter an IPv4 address and either a prefix length (`26` or `/26`) or a contiguous dotted subnet mask (`255.255.255.192`). Results update automatically. The address field accepts a host or network address; enter the prefix in the separate mask field.

The calculator shows the network address and CIDR, first and last usable addresses, broadcast address, usable host count, total addresses, subnet mask, wildcard mask, prefix length, and host bits. For example, `192.168.10.193` with `/26` gives network `192.168.10.192`, usable range `192.168.10.193`–`192.168.10.254`, broadcast `192.168.10.255`, and 62 usable hosts out of 64 addresses.

Prefixes `/0` through `/32` are supported. `/31` is treated as a point-to-point subnet with two usable endpoints; `/32` represents a single host. Neither has a broadcast address. Host counts describe subnet capacity and do not exclude special-purpose or reserved addresses. Invalid inputs hide and clear previous results. Switching tabs preserves both tools' inputs; the calculator does not change ACL rules.

## Generated command examples

For action `permit`, protocol `tcp`, source `any`, destination `203.0.113.10`, a blank source port, destination port `80` (HTTP), ACL name `WEB_IN`, and inbound attachment:

**Cisco ASA**, using interface name `outside`:

```text
access-list WEB_IN extended permit tcp any host 203.0.113.10 eq 80
access-group WEB_IN in interface outside
```

**Cisco IOS / IOS XE**, using interface `Gi0/0/0`:

```text
ip access-list extended WEB_IN
 permit tcp any host 203.0.113.10 eq 80
exit
interface Gi0/0/0
 ip access-group WEB_IN in
exit
```

Leave the interface field blank to generate ACL commands without attachment commands. If adding entries to an existing ACL, enter its existing name. Review rule order and the existing interface configuration before applying commands; the tool does not inspect the device or deploy configuration.


## Practical workflows

### ACL packet tester

Select **Test this ACL** beside the generated configuration. It uses the current editor rows directly and updates when you edit, add, remove or reorder rules. Enter concrete IPv4 source/destination hosts and numeric TCP/UDP ports from 0 to 65535. Rule addresses accept the existing any/host/CIDR syntax, and rule ports accept a number, an inclusive range, or blank for any. Invalid rules or packet fields stop the calculation; they never become an implicit any.

The result gives PERMIT or DENY, the first matching row number, and a reason. **Expand rule trace** explains each preceding skipped rule. An IP rule matches TCP, UDP and ICMP; ports are ignored for IP/ICMP rules and for ICMP packets. The editor does not model ICMP types. The decision belongs to this ACL alone, independently of routing, NAT, ASA state and reachability.

Presets populate editable fields for DHCP Discover, relay request, server-to-relay reply, direct renewal, HTTP, HTTPS, DNS, SSH and ICMP echo. Each describes one exchange leg:

| Leg | Source | Destination |
| --- | --- | --- |
| Initial Discover | 0.0.0.0 UDP 68 | 255.255.255.255 UDP 67 |
| Relayed request | confirmed relay IP UDP 67 | server IP UDP 67 |
| Server-to-relay reply | server IP UDP 67 | relay IP UDP 67 |
| Direct renewal | addressed client UDP 68 | server IP UDP 67 |
| Direct renewal reply | server IP UDP 67 | client IP UDP 68 |

The preset IPs are examples; change them or select named values to match the practical. Permitting a broadcast in an ACL does not make a routed firewall forward broadcasts.

### Shared topology

**Topology** has editable Devices, Subnets, VLANs, Interfaces, Links and Hosts tables. Add/remove rows, select referenced devices/subnets and enter manual addresses. Named selectors beside tool address fields copy a defined value into the field; it remains editable. Copies are snapshots: later renaming or changing a topology address does not silently rewrite existing ACL rules or manual tool values. Re-select the named value when you want that update.

Interface modes are access, trunk, svi, transit and unused. Use a single interface or a range such as Fa0/1-4; comma-separated ports are supported. A VLAN/SVI assignment must reference its VLAN's subnet. Both distinct ends of a transit network use the same subnet definition. The checker flags overlapping interface assignments (including Gi/GigabitEthernet aliases), repeated interface IPs, overlapping subnet definitions, dangling links, addresses outside the usable subnet, and LAN gateways/DHCP endpoints at network or broadcast addresses.

**Load practical example** is optional and confirms replacement if any table is populated. The example includes ASW1, DSW1, R1, VLAN 10 at 192.168.10.192/26, gateway .254, a /30 DSW-to-router transit, R1 DHCP-server address 10.1.1.1 and a static admin at 192.168.10.193. Its two default static routes supply the forward and return IP paths. DHCP reply trust is deliberately left for review on the switch uplinks.

**Export topology** downloads local JSON; **Import topology** validates that backup and confirms replacement. Export before reloading or closing. All data otherwise lives only in the page session. No local server, account, network request or package is needed to use any tool.

### Switch and DHCP

Choose device names and a DHCP-server IP in **Switch & DHCP**. Shared assignments are used when devices exist. **Addressing source → Use standalone manual addressing** allows independent use even with a populated topology; expand its manual form for one VLAN, endpoint ports, trunks, optional unused ports and explicit reply-port choices. Use Topology for multiple VLANs and routed transit interfaces.

Configuration is separated into access-switch, distribution-switch and IOS DHCP-server blocks, each with its own Copy button. Generated commands cover VLANs, endpoint access ports, allowed trunk VLANs, SVI addressing, ip routing, routed transit interfaces, client-facing helper-addresses and DHCP pools. The server block includes its entered interface addresses. Routing remains in the separate Routing & Management blocks.

The requested DHCP interval is implemented by excluding other usable addresses from the IOS pool. The gateway, static hosts and entered infrastructure IPs are always excluded, even if they lie inside the requested interval. In the practical example, .193 is reserved for the static admin and .254 for the gateway, so dynamic leases can use .194–.253.

Defences are selected explicitly:

- A single-host profile applies only to access endpoint ports; selecting it on an uplink or routed port is rejected. Enable port security, optionally sticky learning, and choose restrict, shutdown or protect.
- Enable snooping and answer **Receives legitimate DHCP replies?** for every active Layer 2 port of the selected switches. Review is unanswered; yes may be selected on multiple legitimate uplinks/server ports. No trust commands are generated until the answers are complete. A switch relaying locally may legitimately have no trusted Layer 2 reply ingress; the output warns you to check that case.
- Optional per-client-port DHCP rate limits require snooping. Optional PortFast/BPDU Guard apply to endpoint profiles. Only explicitly assigned unused ports are shut down when shutdown is selected.
- **DHCP across a firewall** shows observed addresses, UDP ports and directions for each leg. Confirm the relay source and observed addresses before generating separate forward/return ACL entries. Changing an observed input revokes that confirmation. These ACLs are not automatically attached or merged into the main editor.

### Routing, management and source validation

**Routing & Management** accepts multiple IOS/ASA route rows with destination CIDR and concrete next hop. ASA also requires nameif. Forward and return traces follow entered connected networks, explicit links and the longest matching entered static route, stopping at the exact missing gateway, route, next-hop interface or transit link. A completed trace is an entered IP path, not proof of live forwarding.

Enable the IOS SSH profile and choose an admin host/management CIDR, managed device, target IP, domain and last existing VTY line. The profile creates a standard management ACL with IOS wildcard masks, SSH v2 and local login, with credential placeholders. Check show line and cover all actual VTY lines (0–4 or 0–15); fill placeholders before applying commands.

The three source-validation controls have distinct purposes:

| Control | Placement and check | Static hosts |
| --- | --- | --- |
| IP Source Guard | Endpoint Layer 2 access port; validates IP source against a DHCP snooping/static source binding | Supply attached switch, one port and MAC; generates IP/MAC/VLAN/port binding |
| Dynamic ARP Inspection | Selected VLANs; validates ARP IP-to-MAC claims against bindings or an ARP ACL | Generates static-host ARP ACL entries; infrastructure ARP trust is selected separately |
| Routed source filtering | Routed ingress; validates the source prefix using an IOS/ASA extended ACL | Does not use DHCP bindings or validate MAC identity; same-prefix spoofing is not detected |

For IPSG/DAI, enable DHCP snooping and explicitly confirm that all static endpoint hosts/bindings and infrastructure ARP trust have been reviewed. Their commands appear in the appropriate switch configuration. Incomplete bindings stop generation. Routed filtering is generated in its own platform-specific block and can optionally admit an initial DHCP broadcast. Merge with the existing interface ACL before applying it; an interface attachment can replace the existing policy.

IOS ACL networks use wildcard masks; ASA ACL networks use subnet masks. Static-route network masks are subnet masks on both platforms. Inspection commands do not apply configuration: leave the ACL Generator interface blank to generate entries only, then inspect the existing ACL/order/attachment before merging or applying anything.

### Verification

**Verification** lists the device/endpoint, an inspection command or PC action, the expected observation and one useful next check. It follows successfully generated feature plans and flags incomplete plans rather than displaying stale configuration. Each verification command/action has its own Copy button and is separate from configuration.

Checks cover VLAN/trunk/SVI state, fresh DHCP and renewal, reservations, relay directions, snooping bindings, port-security counters and violation-mode differences, rate-limit/err-disable checks, PortFast/BPDU Guard, unused-port shutdown, routes, authorised/unauthorised SSH, legitimate/unexpected IP sources and ARP, and policy-permitted HTTP versus denied traffic. ACL checks inspect the interface, direction and matching entry/counter. Device sequence numbers need not equal editor row numbers.

Feature availability and exact syntax depend on the Packet Tracer device model / IOS image or physical device. No simulator/device support is assumed for IPSG, DAI, snooping/rate limits, RSA options, VTY counts or routed-port commands. The app provides reviewable commands and checks; actual device support and outcomes remain to be verified.

### Cisco references

The following optional online references informed command handling. They are ordinary links, not runtime dependencies:

- [Catalyst DHCP and snooping configuration](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/software/release/37e/consolidated_guide/b_37e_consolidated_3850_cg/configuring_dhcp.html)
- [Cisco DAI and IP Source Guard troubleshooting](https://www.cisco.com/c/en/us/support/docs/switches/lan-switch-software/222274-troubleshoot-dynamic-arp-inspection-dai.html)
- [Cisco ASA DHCP relay and packet captures](https://www.cisco.com/c/en/us/support/docs/security/adaptive-security-appliance-asa-software/116265-configure-product-00.html)

## Scope and limitations

- The ACL Generator handles IPv4 extended ACLs. The SSH profile separately emits a standard VTY management ACL. IPv6 is not implemented.
- Rules and tool settings exist only in the current page session. Topology can be exported/imported as local JSON; this backup does not include ACL rows, routes or feature selections.
- The tool generates configuration but never connects to or configures a device. NAT and ASA connection state are not simulated. Route paths use only entered connected networks, explicit transit links and static routes; recursive next hops, ECMP, dynamic routing and Layer 2 forwarding are not resolved.
- Generated commands require review against the target device and its existing configuration.

## Project files

| File | Purpose |
| --- | --- |
| `README.md` | Project overview, usage, examples, and known limitations. |
| `.gitignore` | Excludes local `AGENTS.md` instruction files from version control. |
| `LICENSE` | MIT license. |
| `toolkit.html` | Standalone practical toolkit with all styles, scripts and assets embedded. |
| `tests/ACCEPTANCE.md` | Acceptance results, browser checks and remaining device verification. |
| `tests/generator.cjs` | Original regression checks plus packet acceptance cases, topology conflicts, device configuration, DHCP reservations, static bindings, routing, SSH, source filters and verification. |

## Development and documentation

The application has no build step. After changing the HTML, open it in a browser and check both platforms, all protocols, validation errors, interface attachment, copying, and calculator tab behavior as relevant to the change. With Node.js installed, run the regression checks from the repository directory:

```sh
node tests/generator.cjs
```

The checks execute both embedded scripts, including initialization and event wiring, using a simulated DOM. They also exercise pure policy/configuration functions. Browser layout, native controls and actual clipboard/device behaviour still require browser/device checks. See [acceptance results](tests/ACCEPTANCE.md) for this update.

For every update, review this README and revise it whenever behavior, features, setup, examples, files, or limitations change. Keep examples consistent with the implementation.

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Artud1tu.

The application footer credits creator [Artud1tu](https://github.com/Artud1tu) and includes an expandable copy of the full MIT License, available offline within the HTML file.
