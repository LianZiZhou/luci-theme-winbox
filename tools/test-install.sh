#!/bin/sh
# Runs inside a booted OpenWrt container: install the package, open the login page and the desktop,
# remove the package again.   usage: test-install.sh <package.apk|package.ipk>
pkg=$1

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

. /etc/openwrt_release
echo "== $DISTRIB_DESCRIPTION, $(basename "$pkg")"

for i in $(seq 1 30); do
	get /cgi-bin/luci/ | grep -q luci_password && break
	[ "$i" = 30 ] && fail "LuCI does not answer before the installation"
	sleep 1
done

old=$(base)

case $pkg in
	*.apk) apk add --allow-untrusted "$pkg" || fail "installation" ;;
	*.ipk) opkg install "$pkg" || fail "installation" ;;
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
echo "ok: files are served"

case $pkg in
	*.apk) apk del luci-theme-winbox || fail "removal" ;;
	*.ipk) opkg remove luci-theme-winbox || fail "removal" ;;
esac

[ "$(base)" = "$old" ] || fail "the previous theme is not restored: $(base), was $old"
[ ! -e /www/luci-static/winbox/cascade.css ] || fail "files are left behind"
get /cgi-bin/luci/ | grep -q luci_password || fail "LuCI does not answer after the removal"
echo "ok: removed, $old is active again"
