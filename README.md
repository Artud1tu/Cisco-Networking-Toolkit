# Cisco ACL Generator

A browser-based tool for generating IPv4 extended access control list (ACL) commands for Cisco ASA and Cisco IOS / IOS XE. Build a rule using the form, then copy the generated configuration.

The application is designed as a single, offline HTML file with embedded CSS and JavaScript. It does not require a backend, package installation, or an external AI service.

## Features

- Generate extended ACL syntax for Cisco ASA and Cisco IOS / IOS XE.
- Build rules using dedicated action, protocol, address, and port fields.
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
2. Open `aclgenerator.html` directly in a modern browser.
3. Select **Cisco ASA firewall** or **Cisco IOS / IOS XE**.
4. Enter an ACL name.
5. Enter the traffic details. Optionally enter an interface and direction.
6. Review the generated commands and select **Copy commands**.

Configuration updates automatically as inputs change. Invalid inputs clear the output and display a validation message.

## Manual rules

Select the action and protocol, then enter the source and destination addresses. For TCP or UDP, leave a port blank for any port, enter a number from `0` to `65535`, or enter an ascending range such as `8000-8100`. Service menus populate numeric port values.

Addresses must be `any`, a single IPv4 address, or a CIDR subnet. Use the network address for a subnet: `192.168.10.192/26` is valid, while `192.168.10.193/26` produces a correction message. Ports do not apply to ICMP or IP rules.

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

## Scope and limitations

- IPv4 extended ACL generation only; IPv6 and standard ACLs are not implemented.
- The form generates one rule at a time; the page does not maintain a saved rule list.
- The tool does not configure NAT, routing, DHCP relay, or device connectivity.
- Generated commands require review against the target device and its existing configuration.

## Project files

| File | Purpose |
| --- | --- |
| `README.md` | Project overview, usage, examples, and known limitations. |
| `.gitignore` | Excludes local `AGENTS.md` instruction files from version control. |
| `LICENSE` | MIT license. |
| `aclgenerator.html` | Standalone application with embedded styles and JavaScript. |
| `tests/generator.cjs` | Regression checks for ACL output, subnet calculations, validation, and tab navigation. |

## Development and documentation

The application has no build step. After changing the HTML, open it in a browser and check both platforms, all protocols, validation errors, interface attachment, copying, and calculator tab behavior as relevant to the change. With Node.js installed, run the regression checks from the repository directory:

```sh
node tests/generator.cjs
```

For every update, review this README and revise it whenever behavior, features, setup, examples, files, or limitations change. Keep examples consistent with the implementation.

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Artud1tu.
