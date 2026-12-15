'use strict';
'require baseclass';

/*
 * WinBox 4 1:1 SVG icon set for luci-theme-winbox (Apache-2.0).
 *
 * Grid: 20x20 icons and 12x12 icons, uniform 1.5px stroke, round caps and joins.
 * Explicit tagged path strings preserve all 4 WinBox 4 color channels in exact paint order:
 *   "M..."   -> channel 1 stroke (class "")     — var(--icon) / var(--iconhover)
 *   "!M..."  -> channel 1 fill   (class "f")    — currentColor fill, no stroke
 *   "+M..."  -> channel 2 stroke (class "b")    — var(--iconaccent) when .two / .two2
 *   "+!M..." -> channel 2 fill   (class "b f")  — var(--iconaccent) fill when .two / .two2
 */

const I20 = {
	home: [ "M16,12v3c0,1.1-.9,2-2,2H6c-1.1,0-2-.9-2-2v-3", "+M10 13L8 11L10 9M4,9v-1.54c0-.67.33-1.29.89-1.66l3.45-2.3c1.01-.67,2.32-.67,3.33,0l2.86,1.91c.96.64,1.18,1.97.47,2.89l-1.1,1.42c-.56.8-1.48,1.28-2.46,1.28h-3.44" ],
	quickset: [ "M3 16L16 3L18 5.01L5.01 18ZM15 8L13 6", "+M15 15L17 13M17 15L15 13M8,5c-1.66,0-3-1.34-3-3M2,5c1.66,0,3,1.34,3,3M5,8c0-1.66,1.34-3,3-3M5,2c0,1.66-1.34,3-3,3" ],
	iface: [ "M2 3V17M2 5H18V15H5V13H2M9 15V17M12 15V17M15 15V17", "+M11 8H15V12H11Z" ],
	wifi: [ "M10 11.5V14.5M3 16H8M12 16H17", "+M8.5 16a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM7.88,9.38c1.17-1.17,3.07-1.17,4.24,0M5.76,7.26c2.34-2.34,6.14-2.34,8.49,0M3.64,5.14c3.51-3.51,9.21-3.51,12.73,0" ],
	fiber: [ "M2.5 5.5h8.5v9h-8.5zM11 7.5h2.2v5H11", "+M5 10h5.5M15 10h2.5M14.6 7.5l2.4-1.5M14.6 12.5l2.4 1.5" ],
	mesh: [ "M15.03 8.7L6.81 4.22M6.04 4.9L9.96 15.1M9.2 15.76L4.8 13.24M11.47 15.37L15.8 10.32", "+M4 3.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM2 12.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM9 16.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM15 9a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z" ],
	bridge: [ "M14 10H12M8 10H6M6 2H3M6 18H3M6 8H2M6 14H2M17 2H14M18 6H14M17 18H14M6 2V18M14 2V18", "+M8.5 10a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z" ],
	ppp: [ "M14 16H6M10 16V11M5 2H15V11H5ZM2.01 9.74V5.74", "+M14.5 16a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM2.5 16a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM8 5H12M8 8H10" ],
	sw: [ "M10 6V17M13 6V17M16 6V14H18M3.91 6V11H2M6.96 6V17H2", "+M2 3H18V6H2Z" ],
	iptv: [ "M3.5 3.5h13a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM7 17h6M10 14v3", "+M6.8 6.6l3.8 2.2-3.8 2.2zM12.4 6.9a3 3 0 0 1 0 3.8" ],
	wg: [ "M10,18.56l4-2.56c3-2.33,3-4.6,3-7v-5s-3.89.39-7-2M10,18.56l-4-2.56c-3-2.33-3-4.6-3-7v-5s3.89.39,7-2", "+M10 14V6M14,7v3c0,.82-.39,1.59-1.3,2.24l-2.7,1.76M6,7v3c0,.82.37,1.61,1.25,2.24l2.75,1.76" ],
	zerotier: [ "M10 3V18M2 3H18", "+M5 11a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z" ],
	vpn: [ "+M8 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM10 11V14", "M10,18.56l4-2.56c3-2.33,3-4.6,3-7v-5s-3.89.39-7-2M10,18.56l-4-2.56c-3-2.33-3-4.6-3-7v-5s3.89.39,7-2" ],
	firewall: [ "M10,18.56l4-2.56c3-2.33,3-4.6,3-7v-5s-3.89.39-7-2M10,18.56l-4-2.56c-3-2.33-3-4.6-3-7v-5s3.89.39,7-2", "+M10,9.53c1.18-1.68.08-3.96-.51-4.53,0,1.72-1.13,2.68-1.86,3.4-.72.71-1.18,1.83-1.18,2.83,0,1.88,1.59,3.4,3.55,3.4s3.55-1.52,3.55-3.4c0-.87-.62-2.23-1.18-2.83-1.06,1.7-1.65,1.7-2.36,1.13" ],
	ip: [ "M10 15V12M8.5 16.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM12 3V6H15V3V9M5 5L7 9L9 5", "+M3 12H17" ],
	ipv6: [ "M15 3H12V6H15V9H12V6M5 5L7 9L9 5M10 15V12M8.5 16.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z", "+M3 12H17" ],
	ip6: [ "M15 3H12V6H15V9H12V6M5 5L7 9L9 5M10 15V12M8.5 16.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z", "+M3 12H17" ],
	routing: [ "+M16 3L18 5L16 7M2,15h2.44c.98,0,1.9-.48,2.46-1.28l5.21-7.44c.56-.8,1.48-1.28,2.46-1.28h3.44", "M16 13L18 15L16 17M2,5h2.44c.98,0,1.9.48,2.46,1.28l5.21,7.44c.56.8,1.48,1.28,2.46,1.28h3.44" ],
	addr: [ "M10 17.8c3.8-3.8 5.8-6.4 5.8-9.3a5.8 5.8 0 0 0-11.6 0c0 2.9 2 5.5 5.8 9.3z", "+M8 8.3a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z" ],
	dhcp: [ "M2.5 4.5h11M2.5 9h5.5M2.5 13.5h4.5", "+M8.6 13.2a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0zM13.2 10.7v2.5l1.7 1.2" ],
	dns: [ "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM3.88 7.81H16.12M3.88 12.19H16.12M6.5 10a3.5 7 0 1 0 7 0a3.5 7 0 1 0 -7 0z", "+M17,3c1.17,1.17-1.01,5.26-4.88,9.12s-7.95,6.05-9.12,4.88" ],
	hosts: [ "M18 13H5V9M18 17H9V14", "+M2 4H18V9H2Z", "!M4 6.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z" ],
	routes: [ "+M16 3L18 5L16 7M2,15h2.44c.98,0,1.9-.48,2.46-1.28l5.21-7.44c.56-.8,1.48-1.28,2.46-1.28h3.44", "M16 13L18 15L16 17M2,5h2.44c.98,0,1.9.48,2.46,1.28l5.21,7.44c.56.8,1.48,1.28,2.46,1.28h3.44" ],
	neigh: [ "M6 11V5M6 17V14M12 7V3M8.53 16.74L6 18L2 16V3L6 5L12 2L18 5V9.59", "+M15.13,15.13s.02-.01.03-.02h0c1.13-1.17,1.13-3.02,0-4.18-1.16-1.2-3.06-1.23-4.26-.07,0,0-.02.02-.03.03-1.17,1.18-1.16,3.09.03,4.26,1.18,1.16,3.06,1.15,4.23,0M15.13 15.13L18 18" ],
	arp: [ "M3.5 7V8M9 7V8M14.5 7V8M14.5,14v1c0,1.1.9,2,2,2h1.5M9,14v1c0,1.1.9,2,2,2h1.5M3.5,14v1c0,1.1.9,2,2,2h1.5", "+M7.5 10H10.5V13H7.5ZM13 10H16V13H13ZM2 10H5V13H2ZM7.5 3H10.5V6H7.5ZM13 3H16V6H13ZM2 3H5V6H2Z" ],
	queues: [ "M17.15,8c.3.82.46,1.7.46,2.62,0,1.22-.29,2.36-.8,3.38M3.19,14c-.51-1.02-.8-2.17-.8-3.38,0-4.21,3.41-7.62,7.62-7.62,1.05,0,2.05.21,2.96.6M10 17H18M10 17H2M10 17V14", "+M11.61 11.47L17 3M7,14c0-1.66,1.34-3,3-3s3,1.34,3,3" ],
	system: [ "M8 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z", "+M15.38,12.18c-.2.45-.1.97.24,1.32l.04.04c.57.57.57,1.49,0,2.06s-1.49.57-2.06,0h0l-.04-.04c-.48-.46-1.25-.45-1.71.03-.22.22-.34.52-.34.83v.12c0,.8-.65,1.45-1.45,1.45s-1.45-.65-1.45-1.45v-.07c-.01-.49-.32-.93-.79-1.1-.45-.2-.97-.1-1.32.24l-.04.04c-.57.57-1.49.57-2.06,0-.57-.57-.57-1.49,0-2.06h0l.04-.04c.46-.48.45-1.25-.03-1.71-.22-.22-.52-.34-.83-.34h-.12c-.8,0-1.45-.65-1.45-1.45s.65-1.45,1.45-1.45h.06c.49-.01.93-.32,1.1-.79.2-.45.1-.97-.24-1.32l-.04-.04c-.57-.57-.57-1.49,0-2.06.57-.57,1.49-.57,2.06,0l.04.04c.35.34.87.44,1.32.24h.06c.44-.19.73-.62.73-1.1v-.12c0-.8.65-1.45,1.45-1.45s1.45.65,1.45,1.45v.06c0,.67.55,1.2,1.22,1.2.31,0,.61-.12.83-.34l.04-.04c.57-.57,1.49-.57,2.06,0,.57.57.57,1.49,0,2.06l-.04.04c-.34.35-.44.87-.24,1.32v.06c.19.44.62.73,1.1.73h.12c.8,0,1.45.65,1.45,1.45s-.65,1.45-1.45,1.45h-.07c-.48,0-.91.29-1.1.73Z" ],
	service: [ "+M17 8V3H8", "M8 17H17V8H8M8 8V3H3V8", "+M8 17H3V8H8Z" ],
	files: [ "M16 8V5H8.44L7.44 3H2.56V17", "+M19 8H5.56L2.56 17H16Z" ],
	log: [ "+M7 8H13M7 11H13M7 14H11", "M4 5H16V17H4ZM6 3V5M10 3V5M14 3V5" ],
	graph: [ "M18,10v5.6c0,1.33-1.07,2.4-2.4,2.4H4.4c-1.33,0-2.4-1.07-2.4-2.4M2,10v-5.6c0-1.33,1.07-2.4,2.4-2.4h11.2c1.33,0,2.4,1.07,2.4,2.4", "+M2 13L5 10L7 12L10 9L13 12L18 7" ],
	stats: [ "M2,18l4-6,4,1,4-5,4,7", "+M2,11l4-6,4,3,4-6,4,5", "M2 18H14" ],
	tools: [ "M18 15H2L4 11H16ZM2 15V18H18V15M10 13L12.57 6.82", "+M11 4.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z" ],
	partition: [ "M15.66,15.66c-3.12,3.12-8.19,3.12-11.31,0s-3.12-8.19,0-11.31,8.19-3.12,11.31,0M10 10V2", "+M15.66,4.34c3.12,3.12,3.12,8.19,0,11.31M15.66 15.66L10 10L15.66 4.34" ],
	supout: [ "M4 4V2H12L17 7V18H5M17 7H12V2", "+M3 7V15L8 11Z" ],
	store: [ "M3.5 6.8h13l-.9 9.4a1 1 0 0 1-1 .9H5.4a1 1 0 0 1-1-.9z", "+M7 6.8V5.3a3 3 0 0 1 6 0v1.5M7.5 10.8h1M11.5 10.8h1M7.5 13.8h1M11.5 13.8h1" ],
	terminal: [ "+M5 2H15A3 3 0 0 1 18 5V15A3 3 0 0 1 15 18H5A3 3 0 0 1 2 15V5A3 3 0 0 1 5 2Z", "M5 5L7 7L5 9M9 9H14" ],
	nas: [ "M3 3.5h14v5.5H3zM3 11h14v5.5H3z", "+M6 6.2h.01M6 13.8h.01M11 6.2h3.2M11 13.8h3.2" ],
	docker: [ "M2.2 11.2h15.6c0 3.8-3.1 6.3-7.8 6.3s-7.8-2.5-7.8-6.3z", "+M5 11.2v-3h2.8v3M7.8 8.2h2.8v3M7.8 8.2v-3h2.8v3M10.6 8.2h2.8v3" ],
	modem: [ "+M3 14V17M6.5 17V12M10 17V9", "M13.5 17V5M17 17V2" ],
	diag: [ "M2 3H18V15H2ZM7 18H13M10 15V18", "+M10 5V13M10 10H16M4 7H10" ],
	ping: [ "M8.2 10a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z", "+M5.5 14.5a6.4 6.4 0 0 1 0-9M14.5 5.5a6.4 6.4 0 0 1 0 9M2.8 17.2a10.2 10.2 0 0 1 0-14.4M17.2 2.8a10.2 10.2 0 0 1 0 14.4" ],
	trace: [ "M2.3 15.8a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0zM13.9 4.2a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z", "+M6.1 15.8h5.2a2.9 2.9 0 0 0 0-5.8H8.7a2.9 2.9 0 0 1 0-5.8h5.2" ],
	lookup: [ "M3 8.8a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0 -11.6 0zM13.2 13.2 17.5 17.5", "+M7.4 7.5a1.5 1.5 0 1 1 1.4 2v.6M8.8 12h.01" ],
	torch: [ "M7 17.5h6M8 14.5h4l.8-4.5H7.2z", "+M10 8.5c-1.8 0-2.8-1.2-2.8-2.8 0-1.4 1.3-2.5 2.8-3.7 1.5 1.2 2.8 2.3 2.8 3.7 0 1.6-1 2.8-2.8 2.8z" ],
	sniffer: [ "M2.5 5.5h15v9h-15zM2.5 6.5l7.5 4.8 7.5-4.8", "+M11.6 13.8a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0zM16.1 15.7 18 17.6" ],
	wol: [ "M5.5 5.8a6.8 6.8 0 1 0 9 0", "+M10 2.5v6.5M3.5 3.5l1.8 1.8M16.5 3.5l-1.8 1.8" ],
	ipscan: [ "M2.5 10a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0zM5.8 10a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0 -8.4 0z", "+M10 10 15.3 4.7M8.8 10a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0z" ],
	backup: [ "M4 8V2H12L17 7V18H12M17 7H12V2", "+M6.5 10.96V18.04M10.04 14.5L6.5 18.04L2.96 14.5" ],
	health: [ "M8.5 3.5a1.5 1.5 0 0 1 3 0v7.6a3 3 0 1 1-3 0z", "+M10 11.5v2.2M8.9 14a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0zM13.5 6h2.5M13.5 9h2" ],
	hdd: [ "M3 7H17M3 11H17", "+M13 3V17", "M3 3H17V17H3Z" ],
	temp: [ "M8.5 3.5a1.5 1.5 0 0 1 3 0v7.6a3 3 0 1 1-3 0z", "+M10 9.5v4.5M9 14a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z" ],
	sidebar: [ "+M3 3H7V17H3Z", "M10 3H17V17H10" ],
	resources: [ "+M10 15L14 7", "M13,17.41c2.93-1.19,5-4.06,5-7.41,0-4.42-3.58-8-8-8S2,5.58,2,10c0,3.36,2.07,6.23,5,7.41", "+M5,10c0-2.76,2.24-5,5-5,.47,0,.93.07,1.36.19" ],
	admin: [ "M18 15H3V5H18", "+M7 11L9 9M9 11L7 9M12 11L14 9M14 11L12 9" ],
	ssh: [ "M3,16v-2c0-2.21,1.79-4,4-4M7 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z", "+M12.13,12.87s-.01-.02-.02-.03h0c-1.17-1.13-3.02-1.13-4.18,0-1.2,1.16-1.23,3.06-.07,4.26,0,0,.02.02.03.03,1.18,1.17,3.09,1.16,4.26-.03,1.16-1.18,1.15-3.06,0-4.23M12.13 12.87L17 8M17 12L18 11" ],
	user: [ "+M10 5.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0zM7,18v-5c0-1.66,1.34-3,3-3h5c1.66,0,3,1.34,3,3v2", "M7.5,8c-1.38,0-2.5-1.12-2.5-2.5s1.12-2.5,2.5-2.5c.35,0,.67.07.97.2M2,15v-2c0-1.66,1.34-3,3-3" ],
	software: [ "M2 9H18", "!M4 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM7 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z", "+M4 3H16A2 2 0 0 1 18 5V15A2 2 0 0 1 16 17H4A2 2 0 0 1 2 15V5A2 2 0 0 1 4 3Z" ],
	startup: [ "+M13 9L18 13L13 17Z", "M3 6H17M3 10H9M3 14H9" ],
	history: [ "M7,8l-2,2-2-2M5,10v-2c0-2.76,2.24-5,5-5s5,2.24,5,5v8", "+M3 16H7M3 13H7" ],
	cron: [ "+M10 14.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0zM14.5 10V14.5L17.66 17.66", "M8 17H2V7H14M4.5,7v-2c0-1.93,1.57-3.5,3.5-3.5s3.5,1.57,3.5,3.5v2" ],
	mounts: [ "M3 7H17M3 11H17", "+M13 3V17", "M3 3H17V17H3Z" ],
	leds: [ "M7.2 14.5c0-2-2.7-2.8-2.7-6.2a5.5 5.5 0 0 1 11 0c0 3.4-2.7 4.2-2.7 6.2zM8 17.5h4", "+M10 14.5V9.2M8.2 8l1.8 1.5L11.8 8" ],
	flash: [ "+M6 6L10 2L14 6M10 14V2", "M2,10v4c0,1.66,1.34,3,3,3h10c1.66,0,3-1.34,3-3v-4" ],
	upgrade: [ "+M6 6L10 2L14 6M10 14V2", "M2,10v4c0,1.66,1.34,3,3,3h10c1.66,0,3-1.34,3-3v-4" ],
	reboot: [ "+M10 2V7", "M4.23 16.97V14.14H7.06M5.05,14.95c2.73,2.73,7.17,2.73,9.9,0s2.73-7.17,0-9.9c-.64-.64-1.38-1.13-2.17-1.48", "!M5.27 4.07a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM2.66 7.01a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM2.06 10.84a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z" ],
	power: [ "M6 4.2a7.5 7.5 0 1 0 8 0", "+M10 2.5v7.5" ],
	cpu: [ "M6.79 2.5V4.64M10 2.5V4.64M13.21 2.5V4.64M6.79 15.36V17.5M10 15.36V17.5M13.21 15.36V17.5M2.5 13.21H4.64M2.5 10H4.64M2.5 6.79H4.64M15.36 13.21H17.5M15.36 10H17.5M15.36 6.79H17.5", "+M7.86 7.86H12.15V12.15H7.86Z", "M4.64 4.64H15.35V15.35H4.64Z" ],
	conns: [ "M2.5 7h14M13 4l3.5 3-3.5 3", "+M17.5 13h-14M7 10l-3.5 3L7 16" ],
	usb: [ "M10 17.5V4.2M7.6 5.6 10 2.8l2.4 2.8", "+M10 14.2 5.5 11.8V9M10 11.8l4.5-2.4V7M5.5 8h.01M14.5 6h.01" ],
	ddns: [ "M6 8V16H3M12 10V16H17M9 10V18", "+M15,13.72c1.74-.62,3-2.27,3-4.22,0-2.49-2.01-4.5-4.5-4.5-.78,0-1.51.22-2.15.57-.86-1.53-2.47-2.57-4.35-2.57-2.76,0-5,2.24-5,5,0,1.12.38,2.14,1,2.97" ],
	upnp: [ "+M12.5 7H8M15 10L18 7L15 4M11 10L14 7L11 4", "M3 14H6V17H3ZM9 14H12V17H9Z", "+M8,7c-2.49,0-4.5,2.01-4.5,4.5" ],
	block: [ "M2.4 10a7.6 7.6 0 1 0 15.2 0a7.6 7.6 0 1 0 -15.2 0z", "+M4.8 4.8l10.4 10.4" ],
	printer: [ "M6 7V2.5h8V7M6 14H3.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H14", "+M6 11h8v6.5H6z" ],
	share: [ "M12.5 4.8a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM2.9 10a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM12.5 15.2a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0z", "+M7.3 8.8l5.4-2.9M7.3 11.2l5.4 2.9" ],
	lb: [ "+M10,18c-4.42,0-8-3.58-8-8S5.58,2,10,2", "M5 10H17M7 7H15L17 5M7 13.04H15L17 15", "+M14,3.08c-1.18-.68-2.54-1.08-4-1.08C5.58,2,2,5.58,2,10s3.58,8,8,8c1.46,0,2.82-.4,4-1.08" ],
	cert: [ "+M9 18L6 15.07L3 18V8H9Z", "M4 5V2H12L17 7V18H12M17 7H12V2" ],
	cmd: [ "+M5 2H15A3 3 0 0 1 18 5V15A3 3 0 0 1 15 18H5A3 3 0 0 1 2 15V5A3 3 0 0 1 5 2Z", "M5 5L7 7L5 9M9 9H14" ],
	page: [ "M2 3H18V8H2ZM2 11H9M2 14H9M2 17H9", "+M13 17L18 12M13 12H18V17" ],
	lock: [ "+M11 16L17 10L19 12L13 18M13 18L10 19L11 16", "M6 17H2V7H14M4.5,7v-2c0-1.93,1.57-3.5,3.5-3.5s3.5,1.57,3.5,3.5v2M8,12.5c.83,0,1.5-.67,1.5-1.5s-.67-1.5-1.5-1.5-1.5.67-1.5,1.5.67,1.5,1.5,1.5M8 12.5V14.5" ],
	logout: [ "+M6.09 6.09L3.96 3.96M7.5 4.67V2.84M4.67 7.5H2.84", "M5.18,10.92l-1.32,1.32c-1,1-1,2.61,0,3.61s2.61,1,3.61,0l3.39-3.39c1-1,1-2.61,0-3.61M14.53,8.54l1.32-1.32c1-1,1-2.61,0-3.61s-2.61-1-3.61,0l-3.39,3.39c-1,1-1,2.61,0,3.61", "+M16.04 16.04L13.91 13.91M15.33 12.5H17.16M12.5 15.33V17.16" ],
	undo: "M6.67,11.53l-3.27-3.27,3.27-3.27M3.4,8.27h8.98c1.8,0,3.27,1.46,3.27,3.27s-1.46,3.27-3.27,3.27h-.82",
	redo: "M12.38,5l3.27,3.27-3.27,3.27M7.48,14.8h-.82c-1.8,0-3.27-1.46-3.27-3.27s1.46-3.27,3.27-3.27h8.98",
	find: [ "M13.5 13.5L17 17M3 9a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z", "+M12,9c0,1.66-1.34,3-3,3" ],
	windows: [ "M5.5,5.5c0-1.66,1.34-3,3-3h6c1.66,0,3,1.34,3,3v6c0,1.66-1.34,3-3,3", "+M5 6H11A3 3 0 0 1 14 9V15A3 3 0 0 1 11 18H5A3 3 0 0 1 2 15V9A3 3 0 0 1 5 6ZM2 10H14" ],
	newapp: [ "+M18,6c-1.61,0-3-1.39-3-3M12,6c1.61,0,3,1.39,3,3M15,9c0-1.61,1.39-3,3-3M15,3c0,1.61-1.39,3-3,3", "M12.38 3.36L10 2L3 6V14L10 18L17 14V10M3 6L10 10" ],
	memory: [ "M15 5H18M15 10H18M15 15H18M2 5H5M2 10H5M2 15H5", "+M5 3H15V17H5Z" ],
	uptime: [ "+M10 15L14 7", "M13,17.41c2.93-1.19,5-4.06,5-7.41,0-4.42-3.58-8-8-8S2,5.58,2,10c0,3.36,2.07,6.23,5,7.41", "+M5,10c0-2.76,2.24-5,5-5,.47,0,.93.07,1.36.19" ],
	time: [ "+M10 2V10M6 13L10 10", "M2 10H4M18 10H16M10 18V16M7,2.59c-2.93,1.19-5,4.06-5,7.41,0,4.42,3.58,8,8,8s8-3.58,8-8c0-3.36-2.07-6.23-5-7.41" ],
	router: [ "+M15,10V3M11,10V3", "M17,10H3c-.55,0-1,.45-1,1v5c0,.55.45,1,1,1h14c.55,0,1-.45,1-1v-5c0-.55-.45-1-1-1Z", "+!M4.5 13.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z" ],
	about: [ "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM10 14V9", "!M9 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z" ]
};

const I12 = {
	plus: "M3 6H9M6 3V9",
	minus: "M3 6H9",
	close: "M3 3L9 9M3 9L9 3",
	check: "M10,4l-5,5-3-3",
	chev: "M9,4.5l-3,3-3-3",
	chevs: "M9,4.5l-3,3-3-3",
	play: "M4 3L9 6L4 9Z",
	pause: "M4 3V9M8 3V9",
	stop: "M4 3.5H8A.5 .5 0 0 1 8.5 4V8A.5 .5 0 0 1 8 8.5H4A.5 .5 0 0 1 3.5 8V4A.5 .5 0 0 1 4 3.5Z",
	playf: "!M3.5 2v8L10 6z",
	stopf: "!M3 3h6v6H3z",
	add: "M5 2H1V10H11V6M11 3H7M9 1V5",
	newobj: "M8 9H11V1.5H1V4H11M2,7h3v3M1.01 11.01L4.52 7.5",
	newwin: "M8 9H11V1.5H1V4H11M3 7V11M1 9H5",
	max: "M3,6v3h3M9,6v-3h-3",
	restore: "M2,7h3v3M10,5h-3v-3",
	menu: "M9 6H3M9 3H3M9 9H3",
	dots: "!M5 3a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM5 9a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z",
	drag: "!M3.5 3a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM3.5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM3.5 9a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM6.5 3a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM6.5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM6.5 9a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z",
	find: "M8 8L10 10M2 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z",
	filter: "M6 10V7L10 2H2L6 7",
	flist: "M10 2H2L6 7M6 10V7M11 10H9M11 7.5H9M11 5H9",
	cols: "M4.75 3H2M10 3H7.25M4.75 6H2M10 6H7.25M4.75 9H2M10 9H7.25",
	panel: "M1 1H11V11H1ZM8 11V1",
	sidebar: "M1 1H11V11H1ZM4 11V1",
	reset: "M5,5l-2-2L5,1M2.5,6.5c0,1.93,1.57,3.5,3.5,3.5s3.5-1.57,3.5-3.5-1.57-3.5-3.5-3.5h-2",
	reload: "M2 3.5H10M8,5.5l2-2-2-2M10 8.5H2M4,6.5l-2,2,2,2",
	copy: "M10 7H5V2H10ZM7 7V10H2V5H5",
	edit: "M2 10V7L7.5 1.5L10.5 4.5L5 10H2M6 3L9 6",
	comment: "M2,2v9l3-4h5V2H2Z",
	comments: "M10 2H2M2 5H10V9H2M4 7L2 9L4 11",
	trash: "M9 3V11H3V3M2 3H10M4 1H8M5 5V9M7 5V9",
	acts: "M11 1H4L1 6H4L2 11L11 5H7Z",
	wrench: "M8.95,11.01l-2.04-2.04c-2.06.98-4.53.11-5.51-1.95-.54-1.13-.54-2.44,0-3.56l2.41,2.41M3.81,5.87h2.07v-2.07L3.46,1.39c2.06-.98,4.53-.11,5.51,1.95.54,1.13.54,2.44,0,3.56l2.04,2.04",
	flag: "M2 11V1L10 4L2 7",
	info: [ "!M5 1.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z", "M6 4.5V8.5M9.54,2.46c1.95,1.95,1.95,5.12,0,7.07s-5.12,1.95-7.07,0-1.95-5.12,0-7.07" ],
	excl: "!M5.58,7.67c.12.43.73.43.85,0,.4-1.49.94-3.72.94-4.86,0,0,.05-1.82-1.36-1.82s-1.36,1.82-1.36,1.82c0,1.14.54,3.36.94,4.86ZM4.75 10a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0z",
	not: "!M5.58,7.67c.12.43.73.43.85,0,.4-1.49.94-3.72.94-4.86,0,0,.05-1.82-1.36-1.82s-1.36,1.82-1.36,1.82c0,1.14.54,3.36.94,4.86ZM4.75 10a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0z",
	ext: "M3 2H10V9M3,6h3v3M2.01 10.01L5.52 6.5",
	down: "M10 10H2M8,6l-2,2-2-2M6 2V7",
	up: "M10 10H2M8 4L6 2L4 4M6 2V7",
	folder: "M1 11H11V3H6L5 1H1Z",
	folderadd: "M1 11H11V3H6L5 1H1ZM6 5.5v3M4.5 7h3",
	file: "M10 11H2V1H8L10 3ZM8 8.5H4M8 6H4",
	fileadd: "M10 11H2V1H8L10 3ZM6 5.5v3M4.5 7h3",
	rename: "M2 3.5h8v5H2zM5.5 2v8",
	archive: "M11 1V11H1V1ZM7.5 1V4H4.5V1Z",
	qr: "M1.5 1.5h3.2v3.2H1.5zM7.3 1.5h3.2v3.2H7.3zM1.5 7.3h3.2v3.2H1.5zM7.5 7.5h1v1h-1zM9.5 9.5h1v1h-1zM7.5 9.5h.01M9.5 7.5h.01",
	export: "M2 7.5v2.5h8V7.5M6 7.5V2M3.8 4.2 6 2l2.2 2.2",
	import: "M2 7.5v2.5h8V7.5M6 2v5.5M3.8 5.3 6 7.5l2.2-2.2",
	full: "M2 4V2H4M8 2H10V4M2 8V10H4M10 8V10H8",
	tx: "!M8.88,7.02l-2.4-3.27c-.24-.33-.72-.33-.96,0l-2.4,3.27c-.3.4-.01.98.48.98h4.79c.49,0,.78-.58.48-.98Z",
	rx: "!M3.12,4.98l2.4,3.27c.24.33.72.33.96,0l2.4-3.27c.3-.4.01-.98-.48-.98H3.6c-.49,0-.78.58-.48.98Z",
	eye: "M5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM11,6s-2.24,3-5,3S1,6,1,6c0,0,2.24-3,5-3s5,3,5,3Z",
	eyeoff: "M11 6s-2.24 3-5 3S1 6 1 6c0 0 2.24-3 5-3s5 3 5 3ZM2 10L10 2",
	clear: "!M9.6,0H2.4C1.07,0,0,1.07,0,2.4v7.2c0,1.33,1.07,2.4,2.4,2.4h7.2c1.33,0,2.4-1.07,2.4-2.4V2.4c0-1.33-1.07-2.4-2.4-2.4ZM9.21,7.79c.39.39.39,1.02,0,1.41-.2.2-.45.29-.71.29s-.51-.1-.71-.29l-1.79-1.79-1.79,1.79c-.2.2-.45.29-.71.29s-.51-.1-.71-.29c-.39-.39-.39-1.02,0-1.41l1.79-1.79-1.79-1.79c-.39-.39-.39-1.02,0-1.41s1.02-.39,1.41,0l1.79,1.79,1.79-1.79c.39-.39,1.02-.39,1.41,0s.39,1.02,0,1.41l-1.79,1.79,1.79,1.79Z",
	link: "M1 8H4V11H1ZM8 1H11V4H8ZM4 8L8 4",
	eth: "M5.5 1H2.5V5L4 5.5L5.5 5ZM4,5.5v3.5c0,1.1.9,2,2,2s2-.9,2-2v-1M10.76,5.24c-1.52,0-2.76,1.24-2.76,2.76",
	wifi: [ "M8.9,5.94c-.82-.59-1.82-.94-2.9-.94s-2.08.35-2.9.94M10.65,3.5c-1.31-.94-2.91-1.5-4.65-1.5s-3.34.56-4.65,1.5", "!M4.75 9a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0z" ],
	brdg: "M10 2H8V10H10M2 2H4V10H2M2 6H10",
	vlan: "M11 4L6 7L1 4L6 1ZM7.67 6L11 8L6 11L1 8L4.33 6",
	tun: [ "M3,9l-2-3,2-3M9,3l2,3-2,3", "!M3.5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0zM6.5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z" ],
	wg: "M6 1c1.3.8 2.7 1 4 1v4c0 2.5-1.5 4-4 5-2.5-1-4-2.5-4-5V2c1.3 0 2.7-.2 4-1z",
	loop: "M4,10l-2-2,2-2M2,3h5.5c1.38,0,2.5,1.12,2.5,2.5s-1.12,2.5-2.5,2.5H2",
	ppp: "M4.25 6a1.75 1.75 0 1 0 3.5 0a1.75 1.75 0 1 0 -3.5 0zM3,9l-2-3,2-3M9,3l2,3-2,3",
	user: "M4 3a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM10,11v-2c0-1.1-.9-2-2-2h-4c-1.1,0-2,.9-2,2v2",
	host: "M2.85 3H7.15A1.85 1.85 0 0 1 9 4.85V7.15A1.85 1.85 0 0 1 7.15 9H2.85A1.85 1.85 0 0 1 1 7.15V4.85A1.85 1.85 0 0 1 2.85 3ZM5 9V11M5 1V3M9 6H11",
	clock: "M1 6a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM6 1V6L4 8M6 11V10M1 6H2M11 6H10",
	key: "M1.25 8a2.75 2.75 0 1 0 5.5 0a2.75 2.75 0 1 0 -5.5 0zM6 6l4.5-4.5M8.5 3.5L10 5",
	globe: "M1 6a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM1 6H11M4 6a2 5 0 1 0 4 0a2 5 0 1 0 -4 0z",
	route: "M8,2l2,2-2,2M4.54,10c.8,0,1.46-.65,1.46-1.46v-.17c0-.8-.65-1.46-1.46-1.46h-1.09c-.8,0-1.46-.65-1.46-1.46h0c0-.8.65-1.46,1.46-1.46h6.54",
	pin: "M3.71 5.12L7.24 1.58L10.42 4.76L6.89 8.3ZM5.29 6.71L2 10M2.82 4.23L7.77 9.18",
	ban: "M2.5 6a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0zM4 4L8 8",
	zone: "M1.5 1.5h3M7.5 1.5h3v3M10.5 7.5v3h-3M4.5 10.5h-3v-3M1.5 4.5v-3",
	natin: "M2,3l3,3-3,3M5 6H10",
	natout: "M9,4l2,2-2,2M4 6H10M1.25 6a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0zM2.5,1.5c2.49,0,4.5,2.01,4.5,4.5s-2.01,4.5-4.5,4.5",
	mark: "M2 10V7L7.5 1.5L10.5 4.5L5 10H2M6 3L9 6",
	disk: "M1.5 6.5h9v4h-9zM1.5 6.5 3 1.5h6l1.5 5M8 8.5v.01",
	led: "M3.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0zM6 1v.01M6 11v.01M1 6h.01M11 6h.01",
	cpu: "M3 3H9V9H3ZM1 7.5H3M1 4.5H3M9 7.5H11M9 4.5H11M7.5 11V9M4.5 11V9M7.5 3V1M4.5 3V1",
	list: "M4.5 2.5H11M4.5 6H11M4.5 9.5H11M1.5 2.5h.01M1.5 6h.01M1.5 9.5h.01",
	power: "M3.5 2.5a4.5 4.5 0 1 0 5 0M6 1v4.5",
	svc: "M9.36,7.36c-.12.28-.06.61.15.83l.03.03c.36.36.36.93,0,1.29s-.93.36-1.29,0h0l-.03-.03c-.3-.29-.78-.28-1.07.02-.13.14-.21.32-.21.52v.08c0,.5-.41.91-.91.91s-.91-.41-.91-.91v-.04c0-.31-.2-.58-.49-.69-.28-.12-.61-.06-.83.15l-.03.03c-.36.36-.93.36-1.29,0-.36-.36-.36-.93,0-1.29h0l.03-.03c.29-.3.28-.78-.02-1.07-.14-.13-.32-.21-.52-.21h-.08c-.5,0-.91-.41-.91-.91s.41-.91.91-.91h.04c.31,0,.58-.2.69-.49.12-.28.06-.61-.15-.83l-.03-.03c-.36-.36-.36-.93,0-1.29.36-.36.93-.36,1.29,0l.03.03c.22.21.55.27.83.15h.04c.27-.12.45-.39.45-.69v-.08c0-.5.41-.91.91-.91s.91.41.91.91v.04c0,.42.35.75.76.75.19,0,.38-.08.52-.21l.03-.03c.36-.36.93-.36,1.29,0,.36.36.35.93,0,1.29l-.03.03c-.21.22-.27.55-.15.83v.04c.12.27.39.45.69.45h.08c.5,0,.91.41.91.91s-.41.91-.91.91h-.04c-.3,0-.57.18-.69.45ZM5 6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z",
	radio: "M1,5c0-1.28.49-2.56,1.46-3.54M9.54,1.46c.98.98,1.46,2.26,1.46,3.54M8 11L6 5L4 11M8.82,6c.11-.31.18-.65.18-1,0-1.66-1.34-3-3-3s-3,1.34-3,3c0,.35.07.69.18,1",
	sched: "M1.5 2.5h9v8h-9zM1.5 5.5h9M4 1v2M8 1v2",
	temp: "M5 2a1 1 0 0 1 2 0v4.8a2 2 0 1 1-2 0zM6 7.5v1",
	ip: "M6 6V10M9.5 6H2V3H9.5L11 4.5Z",
	ipv6: "M1.5 2.5 3.2 6.5 4.9 2.5M9.8 2.2a2.2 2.2 0 0 0-3 2v.8M6.8 5.2a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM1.5 9h9M6 9v1.8",
	routing: "M8,2l2,2-2,2M4.54,10c.8,0,1.46-.65,1.46-1.46v-.17c0-.8-.65-1.46-1.46-1.46h-1.09c-.8,0-1.46-.65-1.46-1.46h0c0-.8.65-1.46,1.46-1.46h6.54",
	partition: "M10 6.5A4.2 4.2 0 1 1 5.8 2.3v4.2zM7.2 1.5A3.6 3.6 0 0 1 10.8 5.1H7.2z",
	zerotier: "M2 2h8M6 2v8.5M3.2 6.8a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0z",
	mesh: "M5.1 3.3 3.3 5.1M6.9 3.3l1.8 1.8M3.3 6.9l1.8 1.8M8.7 6.9 6.9 8.7M3.5 6h5M4.9 2.4a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0zM1.3 6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0zM8.5 6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0zM4.9 9.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z",
	fiber: "M1.5 3.5h5.5v5H1.5zM7 4.8h1.5v2.4H7M9.5 6H11M9.3 4.2l1.4-.9M9.3 7.8l1.4.9",
	iptv: "M1.5 2h9v6h-9zM4 10.5h4M6 8v2.5M5 3.8l2.5 1.2L5 6.2z",
	store: "M2 4.5h8l-.6 5.8H2.6zM4.2 4.5V3.3a1.8 1.8 0 0 1 3.6 0v1.2",
	quickset: "M1.8 10.2 7.5 4.5M9.2 1.5v2.4M8 2.7h2.4M5 1.8v1.6M4.2 2.6h1.6",
	supout: "M3 3V1H9L11 3V11H6M1 11L5 8L1 5Z",
	colmenu: "M1 3H11M1 6H5M1 9H4M8.75 11L10 8.5H7L8.25 6"
};

const NS = 'http://www.w3.org/2000/svg';
const BASE20 = Object.assign({}, I20);
const BASE12 = Object.assign({}, I12);
const EXTRA20 = {};
const EXTRA12 = {};
let pack20 = null, pack12 = null;
let cur20 = Object.assign({}, BASE20), cur12 = Object.assign({}, BASE12);

function normalizeArgs(a, b) {
	if (a && typeof(a) == 'object' && b === undefined && ('big' in a || 'small' in a))
		return [ a.big, a.small ];

	return [ a, b ];
}

function rebuild(self) {
	cur20 = Object.assign({}, BASE20, EXTRA20, pack20 || {});
	cur12 = Object.assign({}, BASE12, EXTRA12, pack12 || {});

	if (self?.names) {
		self.names.big = Object.keys(cur20);
		self.names.small = Object.keys(cur12);
	}
}

function copyRawSvg(svg, markup) {
	const wrap = document.createElement('div');

	wrap.innerHTML = /^\s*<svg\b/i.test(markup) ? markup : '<svg xmlns="' + NS + '">' + markup + '</svg>';

	const src = wrap.firstElementChild;

	if (!src)
		return;

	if (src.hasAttribute('viewBox'))
		svg.setAttribute('viewBox', src.getAttribute('viewBox'));

	svg.classList.add('mc');

	const walk = (node, inhFill, inhStroke, inhSw) => {
		const fill = node.getAttribute?.('fill') ?? inhFill;
		const stroke = node.getAttribute?.('stroke') ?? inhStroke;
		const sw = node.getAttribute?.('stroke-width') ?? inhSw;

		if (node.localName == 'path') {
			if (fill != null) {
				if (!node.style.fill)
					node.style.fill = fill;
				if (stroke == null && !node.style.stroke)
					node.style.stroke = 'none';
			}
			else if (stroke != null) {
				if (!node.style.fill)
					node.style.fill = 'none';
				if (!node.style.stroke)
					node.style.stroke = stroke;
			}
			if (sw != null && !node.style.strokeWidth)
				node.style.strokeWidth = sw;
		}

		for (const ch of node.children || [])
			walk(ch, fill, stroke, sw);
	};

	walk(src, null, null, null);
	while (src.firstChild)
		svg.appendChild(src.firstChild);
}

function renderItem(svg, item) {
	if (!item)
		return;

	if (typeof(item) == 'string') {
		const cm = /^(!?)(#[0-9a-f]{3,8}):([\s\S]+)$/i.exec(item);

		if (cm) {
			const p = document.createElementNS(NS, 'path');

			p.setAttribute('d', cm[3]);
			if (cm[1] == '!') {
				p.setAttribute('class', 'f');
				p.style.fill = cm[2];
				p.style.stroke = 'none';
			}
			else {
				p.style.stroke = cm[2];
			}
			svg.appendChild(p);

			return;
		}

		const tm = /^([+!]{1,2})/.exec(item);
		const tag = tm ? tm[1] : '';
		const d = tag ? item.slice(tag.length) : item;

		if (!d)
			return;

		const p = document.createElementNS(NS, 'path');
		const c = [ tag.includes('+') ? 'b' : '', tag.includes('!') ? 'f' : '' ].filter(Boolean).join(' ');

		p.setAttribute('d', d);
		if (c)
			p.setAttribute('class', c);
		svg.appendChild(p);

		return;
	}

	if (Array.isArray(item)) {
		const [ d, fill, stroke, sw ] = item;

		if (!d)
			return;

		const p = document.createElementNS(NS, 'path');

		p.setAttribute('d', String(d).replace(/^[+!]{1,2}/, ''));
		if (fill) {
			p.style.fill = fill;
			p.style.stroke = stroke || 'none';
		}
		else if (stroke) {
			p.style.stroke = stroke;
		}
		if (sw != null)
			p.style.strokeWidth = sw;
		svg.appendChild(p);

		return;
	}

	if (typeof(item) == 'object' && item.d) {
		const p = document.createElementNS(NS, 'path');

		p.setAttribute('d', String(item.d).replace(/^[+!]{1,2}/, ''));
		if (item.cls || item['class'])
			p.setAttribute('class', item.cls || item['class']);
		if (item.fill != null)
			p.style.fill = item.fill;
		else if (item.stroke != null)
			p.style.fill = 'none';
		if (item.stroke != null)
			p.style.stroke = item.stroke;
		else if (item.fill && item.fill != 'none')
			p.style.stroke = 'none';
		if (item.strokeWidth != null || item.sw != null)
			p.style.strokeWidth = item.strokeWidth ?? item.sw;
		if (item.opacity != null)
			p.style.opacity = item.opacity;
		svg.appendChild(p);
	}
}

function populate(svg, entry) {
	if (!entry)
		return;

	if (typeof(entry) == 'string') {
		if (/^data:image\//i.test(entry)) {
			svg.setAttribute('viewBox', '0 0 16 16');
			svg.classList.add('mc');

			const img = document.createElementNS(NS, 'image');

			img.setAttribute('href', entry);
			img.setAttribute('width', '16');
			img.setAttribute('height', '16');
			img.setAttribute('preserveAspectRatio', 'xMidYMid meet');
			svg.appendChild(img);
		}
		else if (/^\s*</.test(entry)) {
			copyRawSvg(svg, entry);
		}
		else {
			renderItem(svg, entry);
		}

		return;
	}

	if (Array.isArray(entry)) {
		entry.forEach((d) => renderItem(svg, d));

		return;
	}

	if (typeof(entry) == 'object') {
		if (entry.viewBox || entry.vb)
			svg.setAttribute('viewBox', entry.viewBox || entry.vb);

		if (entry.src) {
			svg.classList.add('mc');

			const img = document.createElementNS(NS, 'image');

			img.setAttribute('href', entry.src);
			img.setAttribute('width', '100%');
			img.setAttribute('height', '100%');
			img.setAttribute('preserveAspectRatio', 'xMidYMid meet');
			svg.appendChild(img);
		}
		else if (entry.svg || entry.html) {
			copyRawSvg(svg, entry.svg || entry.html);
		}
		else if (Array.isArray(entry.paths)) {
			entry.paths.forEach((d) => renderItem(svg, d));
		}
		else if (entry.d) {
			renderItem(svg, entry);
		}
	}
}

return baseclass.extend({
	__init__() {
		this.api = this;
	},

	names: { big: Object.keys(cur20), small: Object.keys(cur12) },

	has(name) { return (name in cur20) || (name in cur12); },

	setPack(bigOrObj, smallMap) {
		const [ big, small ] = normalizeArgs(bigOrObj, smallMap);

		if (big && typeof(big) == 'object')
			pack20 = Object.assign({}, pack20 || {}, big);

		if (small && typeof(small) == 'object')
			pack12 = Object.assign({}, pack12 || {}, small);

		rebuild(this);
	},

	extend(bigOrObj, smallMap) {
		const [ big, small ] = normalizeArgs(bigOrObj, smallMap);

		if (big && typeof(big) == 'object')
			for (const k in big)
				if (!(k in cur20))
					EXTRA20[k] = big[k];

		if (small && typeof(small) == 'object')
			for (const k in small)
				if (!(k in cur12))
					EXTRA12[k] = small[k];

		rebuild(this);
	},

	/* icon(name[, classes]) -> <svg>; the 12px set wins when the class list contains s12 */
	icon(name, cls) {
		const small = !(name in cur20) || (cls && /\bs12\b/.test(cls) && name in cur12);
		const want12 = small || (cls && /\bs12\b/.test(cls));
		const extra = cls ? cls.replace(/\bs(12|20)\b/g, '').trim() : '';
		const svg = document.createElementNS(NS, 'svg');

		svg.setAttribute('viewBox', small ? '0 0 12 12' : '0 0 20 20');
		svg.setAttribute('class', 'ic' + (want12 && !(cls && /\bs20\b/.test(cls)) ? ' s12' : '') + (extra ? ' ' + extra : ''));
		svg.setAttribute('aria-hidden', 'true');
		populate(svg, small ? (cur12[name] || cur12.file) : cur20[name]);

		return svg;
	}
});
