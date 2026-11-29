# Cisco Networking Toolkit

A browser-based toolkit for generating IPv4 extended access control list (ACL) commands for Cisco ASA and Cisco IOS / IOS XE and calculating IPv4 subnets. Build a rule using the ACL Generator form, then copy the generated configuration, or switch to the Subnet Calculator to inspect a network.

The application is designed as a single, offline HTML file with embedded CSS and JavaScript. It does not require a backend, package installation, or an external AI service.

## Features

- Generate extended ACL syntax for Cisco ASA and Cisco IOS / IOS XE.
- Build rules using dedicated action, protocol, address, and port fields.
- Add or remove rule rows and generate multiple entries in order under one ACL name.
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

Use the tabs to switch tools. When a tab has keyboard focus, **Left Arrow** or **Right Arrow** switches tools; **Home** selects ACL Generator and **End** selects Subnet Calculator. Node.js is only needed for the regression checks, not for running the application.

## Manual rules

Select **Add rule** to append a new editable row. New rows default to `permit tcp` with `any` source and destination and blank ports. Each row has its own protocol and service suggestions. Use **Remove rule** to delete an entry; at least one row remains.

Each row includes a read-only **Rule description** that updates automatically with its action, protocol, source and destination addresses, and applicable ports or ranges. Known ports include common service names, such as HTTP for TCP port 80; these names are hints rather than application detection. For example, the initial rule explains that, when it is the first matching entry, it allows TCP traffic from any IPv4 address and source port to host `203.0.113.10` on destination port `80` (HTTP). Invalid rows show a validation message in place of their description. Descriptions are explanatory text in the form and are not added to the copied Cisco commands.

Earlier matching entries take precedence. Descriptions explain individual rules; they do not analyze overlaps, existing device rules, or whether other device settings will allow end-to-end connectivity.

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

## Scope and limitations

- IPv4 extended ACL generation only; IPv6 and standard ACLs are not implemented.
- Rule rows exist only in the current page session; saving, importing, and reordering rows are not implemented.
- The tool does not configure NAT, routing, DHCP relay, or device connectivity.
- Generated commands require review against the target device and its existing configuration.

## Project files

| File | Purpose |
| --- | --- |
| `README.md` | Project overview, usage, examples, and known limitations. |
| `.gitignore` | Excludes local `AGENTS.md` instruction files from version control. |
| `LICENSE` | MIT license. |
| `toolkit.html` | Standalone ACL generator and subnet calculator with embedded styles and JavaScript. |
| `tests/generator.cjs` | Regression checks for single and multiple ACL entries, row addition/removal, subnet calculations, validation, and tab navigation. |

## Development and documentation

The application has no build step. After changing the HTML, open it in a browser and check both platforms, all protocols, validation errors, interface attachment, copying, and calculator tab behavior as relevant to the change. With Node.js installed, run the regression checks from the repository directory:

```sh
node tests/generator.cjs
```

The checks execute the embedded script using a simulated DOM; browser layout and clipboard behavior require manual verification.

For every update, review this README and revise it whenever behavior, features, setup, examples, files, or limitations change. Keep examples consistent with the implementation.

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Artud1tu.

The application footer credits creator [Artud1tu](https://github.com/Artud1tu) and includes an expandable copy of the full MIT License, available offline within the HTML file.
