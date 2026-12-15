#!/bin/sh
# Runs inside a booted OpenWrt container: install the package(s), open the login page and the desktop,
# verify core, legacy and addon assets, and remove everything cleanly.
# usage: test-install.sh <package.apk|package.ipk> [more packages...]
[ "$#" -ge 1 ] || { echo "usage: $0 <pkg...>"; exit 1; }

fail() { echo "FAIL: $*"; exit 1; }
base() { uci -q get luci.main.mediaurlbase; }

# Plain requests, because the login page is answered with status 403, which wget does not show.
# uhttpd drops the request when the sending side closes, so keep it open for a moment.
send() { { cat; sleep 2; } | nc 127.0.0.1 80 2>/dev/null; }
get() { printf 'GET %s HTTP/1.0\r\nHost: localhost\r\nCookie: %s\r\n\r\n' "$1" "$2" | send; }
login() {
	body='luci_username=root&luci_password='
	printf 'POST /cgi-bin/luci/ HTTP/1.0\r\nHost: localhost\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: %d\r\n\r\n%s' "${#body}" "$body" | send
}

# Order packages: core first, then legacy & individual addons, then meta-package last
core_pkg=""
sub_pkgs=""
meta_pkg=""
pkg_mode=""

for p in "$@"; do
	b=$(basename "$p")
	case "$b" in
		*.apk) pkg_mode="apk" ;;
		*.ipk) pkg_mode="ipk" ;;
	esac
	case "$b" in
		luci-theme-winbox_*|luci-theme-winbox-[0-9]*) core_pkg="$p" ;;
		luci-theme-winbox-addons_*|luci-theme-winbox-addons-[0-9]*) meta_pkg="$p" ;;
		*) sub_pkgs="$sub_pkgs $p" ;;
	esac
done

[ -n "$core_pkg" ] || core_pkg="$1"

. /etc/openwrt_release
echo "== $DISTRIB_DESCRIPTION, $# package(s) ($pkg_mode)"

for i in $(seq 1 30); do
	get /cgi-bin/luci/ | grep -q luci_password && break
	[ "$i" = 30 ] && fail "LuCI does not answer before the installation"
	sleep 1
done

old=$(base)

case "$pkg_mode" in
	apk)
		# shellcheck disable=SC2086
		apk add --allow-untrusted "$core_pkg" $sub_pkgs $meta_pkg || fail "installation"
		;;
	ipk)
		opkg install "$core_pkg" || fail "core installation"
		# shellcheck disable=SC2086
		[ -n "$sub_pkgs" ] && { opkg install $sub_pkgs || fail "subpackage installation"; }
		[ -n "$meta_pkg" ] && { opkg install "$meta_pkg" || fail "meta-package installation"; }
		;;
	*) fail "unknown package format: $1" ;;
esac

[ "$(base)" = /luci-static/winbox ] || fail "the theme is not active: $(base)"
sleep 3

get /cgi-bin/luci/ > /tmp/login.html
grep -q 'id="wbl-form"' /tmp/login.html || { head -c 3000 /tmp/login.html; fail "login page"; }
echo "ok: login page"

cookie=$(login | sed -n 's/^[Ss]et-[Cc]ookie: \(sysauth[^;]*\).*/\1/p' | head -n 1)
[ -n "$cookie" ] || fail "login"

get /cgi-bin/luci/admin/status/overview "$cookie" > /tmp/desktop.html
grep -q "WB.start('winbox.shell')" /tmp/desktop.html || { head -c 3000 /tmp/desktop.html; fail "desktop page"; }
echo "ok: desktop page"

for f in /luci-static/winbox/cascade.css /luci-static/resources/winbox/shell.js /luci-static/winbox/fonts/Inter.woff2; do
	get "$f" | head -n 1 | grep -q ' 200 ' || fail "$f is not served"
done

if [ -f /www/luci-static/winbox-legacy/cascade.css ]; then
	for f in /luci-static/winbox-legacy/cascade.css /luci-static/winbox-legacy/banner.png /luci-static/winbox-legacy/logo.png /luci-static/resources/winbox/icons_legacy.js; do
		get "$f" | head -n 1 | grep -q ' 200 ' || fail "$f is not served"
	done
	echo "ok: legacy assets served"
fi

if [ -f /www/luci-static/resources/winbox/addons.json ]; then
	get /luci-static/resources/winbox/addons.json | head -n 1 | grep -q ' 200 ' || fail "addons.json is not served"
	echo "ok: addons.json = $(cat /www/luci-static/resources/winbox/addons.json)"
fi

echo "ok: files are served"

case "$pkg_mode" in
	apk)
		apk del luci-theme-winbox-addons luci-theme-winbox-addon-istore luci-theme-winbox-addon-zwrt luci-theme-winbox-addon-ponwrt luci-theme-winbox-addon-lede luci-theme-winbox-legacy luci-theme-winbox 2>/dev/null || apk del luci-theme-winbox || fail "removal"
		;;
	ipk)
		for p in luci-theme-winbox-addons luci-theme-winbox-addon-istore luci-theme-winbox-addon-zwrt luci-theme-winbox-addon-ponwrt luci-theme-winbox-addon-lede luci-theme-winbox-legacy luci-theme-winbox; do
			opkg status "$p" 2>/dev/null | grep -q "Status:.*installed" && { opkg remove "$p" || fail "removal of $p"; }
		done
		;;
esac

[ "$(base)" = "$old" ] || fail "the previous theme is not restored: $(base), was $old"
[ ! -e /www/luci-static/winbox/cascade.css ] || fail "core files are left behind"
[ ! -e /www/luci-static/winbox-legacy/cascade.css ] || fail "legacy files are left behind"
get /cgi-bin/luci/ | grep -q luci_password || fail "LuCI does not answer after the removal"
echo "ok: removed, $old is active again"
