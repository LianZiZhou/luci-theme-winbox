#
# luci-theme-winbox - WinBox 4 style desktop for OpenWrt LuCI
#
# This is free software, licensed under the Apache License, Version 2.0.
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=WinBox 4 style desktop theme
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all

# modern syntax (subgrid, :has(), regex after arrows) is not understood by the bundled minifiers
LUCI_MINIFY_JS:=0
LUCI_MINIFY_CSS:=0

PKG_VERSION:=2.0.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0 OFL-1.1

define Package/luci-theme-winbox/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.WinBox
	[ "$$(uci -q get luci.main.mediaurlbase)" = "/luci-static/winbox" ] && uci set luci.main.mediaurlbase=/luci-static/bootstrap
	uci commit luci
}
exit 0
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
