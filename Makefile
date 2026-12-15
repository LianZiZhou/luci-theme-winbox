#
# luci-theme-winbox - WinBox 4 style desktop for OpenWrt LuCI
#
# This is free software, licensed under the Apache License, Version 2.0.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-theme-winbox
LUCI_NAME:=luci-theme-winbox
LUCI_TITLE:=WinBox 4 style desktop theme
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all

# modern syntax (subgrid, :has(), regex after arrows) is not understood by the bundled minifiers;
# keep .ut templates uncompiled so packages stay portable across ucode bytecode versions
LUCI_MINIFY_JS:=0
LUCI_MINIFY_CSS:=0
LUCI_MINIFY_UT:=0
CONFIG_LUCI_JSMIN:=
CONFIG_LUCI_CSSTIDY:=
CONFIG_LUCI_UTMIN:=

PKG_VERSION:=2.0.1
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0 OFL-1.1

define Package/luci-theme-winbox/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
if [ -f /etc/uci-defaults/30_luci-theme-winbox ]; then
	( . /etc/uci-defaults/30_luci-theme-winbox ) && rm -f /etc/uci-defaults/30_luci-theme-winbox
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

define Package/luci-theme-winbox/postrm
#!/bin/sh
case "$$1" in *upgrade*) exit 0 ;; esac
[ -n "$${IPKG_INSTROOT}" ] && exit 0
uci -q delete luci.themes.WinBox
cur="$$(uci -q get luci.main.mediaurlbase)"
case "$$cur" in
	/luci-static/winbox|/luci-static/winbox/*)
		fb=""
		for t in bootstrap argon design material; do
			if [ -d "/www/luci-static/$$t" ]; then
				fb="/luci-static/$$t"
				break
			fi
		done
		if [ -z "$$fb" ]; then
			fb="$$(uci -q show luci.themes 2>/dev/null | while IFS= read -r line; do
				case "$$line" in *=*) ;; *) continue ;; esac
				val="$${line#*=}"
				val="$${val#\'}"
				val="$${val%\'}"
				case "$$val" in
					/luci-static/winbox|/luci-static/winbox/*) continue ;;
					/luci-static/*)
						if [ -d "/www$$val" ]; then
							printf '%s\n' "$$val"
							break
						fi
						;;
				esac
			done)"
		fi
		if [ -n "$$fb" ]; then
			uci -q set "luci.main.mediaurlbase=$$fb"
		else
			uci -q delete luci.main.mediaurlbase
		fi
		;;
esac
uci -q commit luci
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
exit 0
endef

ifneq ($(wildcard $(TOPDIR)/feeds/luci/luci.mk),)
include $(TOPDIR)/feeds/luci/luci.mk
else
include ../../luci.mk
endif

# ---------------------------------------------------------------------------
# Companion package: WinBox 3.43 Legacy dual-edition theme
# ---------------------------------------------------------------------------

define Package/luci-theme-winbox-legacy
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=4. Themes
  TITLE:=WinBox 3.43 Legacy dual-edition theme
  DEPENDS:=+luci-theme-winbox
  PKGARCH:=all
endef

define Package/luci-theme-winbox-legacy/description
  Classic WinBox 3.43 visual skin built on top of the shared luci-theme-winbox
  desktop engine. Can be installed alongside WinBox 4 and switched from LuCI
  System Settings.
endef

define Package/luci-theme-winbox-legacy/install
	$(INSTALL_DIR) $(1)
	if [ -d "$(CURDIR)/legacy/htdocs" ]; then \
		$(INSTALL_DIR) $(1)/www; \
		$(CP) "$(CURDIR)/legacy/htdocs/." "$(1)/www/"; \
		find "$(1)/www" -type f -exec chmod 0644 {} +; \
	fi
	if [ -d "$(CURDIR)/legacy/ucode" ]; then \
		$(INSTALL_DIR) $(1)/usr/share/ucode/luci; \
		$(CP) "$(CURDIR)/legacy/ucode/." "$(1)/usr/share/ucode/luci/"; \
	fi
	if [ -d "$(CURDIR)/legacy/root" ]; then \
		$(CP) "$(CURDIR)/legacy/root/." "$(1)/"; \
	fi
	for d in etc/uci-defaults etc/init.d usr/libexec sbin bin; do \
		if [ -d "$(1)/$$d" ]; then \
			find "$(1)/$$d" -type f -exec chmod 0755 {} +; \
		fi; \
	done
endef

define Package/luci-theme-winbox-legacy/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
if [ -f /etc/uci-defaults/30_luci-theme-winbox-legacy ]; then
	( . /etc/uci-defaults/30_luci-theme-winbox-legacy ) && rm -f /etc/uci-defaults/30_luci-theme-winbox-legacy
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

define Package/luci-theme-winbox-legacy/postrm
#!/bin/sh
case "$$1" in *upgrade*) exit 0 ;; esac
[ -n "$${IPKG_INSTROOT}" ] && exit 0
uci -q delete luci.themes.WinBoxLegacy
cur="$$(uci -q get luci.main.mediaurlbase)"
case "$$cur" in
	/luci-static/winbox-legacy|/luci-static/winbox-legacy/*)
		fb=""
		for t in winbox bootstrap argon design material; do
			if [ -d "/www/luci-static/$$t" ]; then
				fb="/luci-static/$$t"
				break
			fi
		done
		if [ -z "$$fb" ]; then
			fb="$$(uci -q show luci.themes 2>/dev/null | while IFS= read -r line; do
				case "$$line" in *=*) ;; *) continue ;; esac
				val="$${line#*=}"
				val="$${val#\'}"
				val="$${val%\'}"
				case "$$val" in
					/luci-static/winbox-legacy|/luci-static/winbox-legacy/*) continue ;;
					/luci-static/*)
						if [ -d "/www$$val" ]; then
							printf '%s\n' "$$val"
							break
						fi
						;;
				esac
			done)"
		fi
		if [ -n "$$fb" ]; then
			uci -q set "luci.main.mediaurlbase=$$fb"
		else
			uci -q delete luci.main.mediaurlbase
		fi
		;;
esac
uci -q commit luci
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
exit 0
endef

# ---------------------------------------------------------------------------
# Addon package: Native iStore / iStoreOS App Store
# ---------------------------------------------------------------------------

define Package/luci-theme-winbox-addon-istore
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=4. Themes
  TITLE:=WinBox Theme Addon - Native iStore / iStoreOS App Store
  DEPENDS:=+luci-theme-winbox
  PKGARCH:=all
endef

define Package/luci-theme-winbox-addon-istore/description
  Native WinBox desktop integration for the iStore / iStoreOS App Store.
endef

define Package/luci-theme-winbox-addon-istore/install
	$(INSTALL_DIR) $(1)
	if [ -d "$(CURDIR)/addons/istore/htdocs" ]; then \
		$(INSTALL_DIR) $(1)/www; \
		$(CP) "$(CURDIR)/addons/istore/htdocs/." "$(1)/www/"; \
	fi
	if [ -d "$(CURDIR)/addons/istore/root" ]; then \
		$(CP) "$(CURDIR)/addons/istore/root/." "$(1)/"; \
	fi
	for d in etc/uci-defaults etc/init.d usr/libexec sbin bin; do \
		if [ -d "$(1)/$$d" ]; then \
			find "$(1)/$$d" -type f -exec chmod 0755 {} +; \
		fi; \
	done
endef

define Package/luci-theme-winbox-addon-istore/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

define Package/luci-theme-winbox-addon-istore/postrm
#!/bin/sh
case "$$1" in *upgrade*) exit 0 ;; esac
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

# ---------------------------------------------------------------------------
# Addon package: Native ZWRT Suite
# ---------------------------------------------------------------------------

define Package/luci-theme-winbox-addon-zwrt
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=4. Themes
  TITLE:=WinBox Theme Addon - Native ZWRT Suite
  DEPENDS:=+luci-theme-winbox
  PKGARCH:=all
endef

define Package/luci-theme-winbox-addon-zwrt/description
  Native WinBox desktop integration for the ZWRT suite: PON, FTTR, Mesh, IPTV,
  SQM, Audit, FWSlot, FWUpdate, Lumen, Prism, and FlowProxy.
endef

define Package/luci-theme-winbox-addon-zwrt/install
	$(INSTALL_DIR) $(1)
	if [ -d "$(CURDIR)/addons/zwrt/htdocs" ]; then \
		$(INSTALL_DIR) $(1)/www; \
		$(CP) "$(CURDIR)/addons/zwrt/htdocs/." "$(1)/www/"; \
	fi
	if [ -d "$(CURDIR)/addons/zwrt/root" ]; then \
		$(CP) "$(CURDIR)/addons/zwrt/root/." "$(1)/"; \
	fi
	for d in etc/uci-defaults etc/init.d usr/libexec sbin bin; do \
		if [ -d "$(1)/$$d" ]; then \
			find "$(1)/$$d" -type f -exec chmod 0755 {} +; \
		fi; \
	done
endef

define Package/luci-theme-winbox-addon-zwrt/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

define Package/luci-theme-winbox-addon-zwrt/postrm
#!/bin/sh
case "$$1" in *upgrade*) exit 0 ;; esac
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

# ---------------------------------------------------------------------------
# Addon package: Native PonWrt (Airoha PON & IPTV)
# ---------------------------------------------------------------------------

define Package/luci-theme-winbox-addon-ponwrt
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=4. Themes
  TITLE:=WinBox native addon for PonWrt (Airoha PON & IPTV)
  DEPENDS:=+luci-theme-winbox
  PKGARCH:=all
endef

define Package/luci-theme-winbox-addon-ponwrt/description
  Native WinBox desktop integration for PonWrt (Airoha PON & IPTV): optical
  transceiver and GPON/EPON/XGPON diagnostics, OMCI/OAM status, VLAN/WAN
  provisioning, and IPTV multicast controls.
endef

define Package/luci-theme-winbox-addon-ponwrt/install
	$(INSTALL_DIR) $(1)
	if [ -d "$(CURDIR)/addons/ponwrt/htdocs" ]; then \
		$(INSTALL_DIR) $(1)/www; \
		$(CP) "$(CURDIR)/addons/ponwrt/htdocs/." "$(1)/www/"; \
		find "$(1)/www" -type f -exec chmod 0644 {} +; \
	fi
	if [ -d "$(CURDIR)/addons/ponwrt/root" ]; then \
		$(CP) "$(CURDIR)/addons/ponwrt/root/." "$(1)/"; \
	fi
	for d in etc/uci-defaults etc/init.d usr/libexec sbin bin; do \
		if [ -d "$(1)/$$d" ]; then \
			find "$(1)/$$d" -type f -exec chmod 0755 {} +; \
		fi; \
	done
endef

define Package/luci-theme-winbox-addon-ponwrt/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

define Package/luci-theme-winbox-addon-ponwrt/postrm
#!/bin/sh
case "$$1" in *upgrade*) exit 0 ;; esac
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

# ---------------------------------------------------------------------------
# Addon package: Native LEDE & ImmortalWrt Plugins Suite
# ---------------------------------------------------------------------------

define Package/luci-theme-winbox-addon-lede
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=4. Themes
  TITLE:=WinBox Theme Addon - Native LEDE & ImmortalWrt Plugins Suite
  DEPENDS:=+luci-theme-winbox
  PKGARCH:=all
endef

define Package/luci-theme-winbox-addon-lede/description
  Native WinBox desktop integration for popular LEDE and ImmortalWrt plugins:
  ZeroTier, UPnP, DDNS, SQM, Samba4/KSMBD, CPUFreq, ARPBind, AutoReboot,
  RAMFree, TurboACC, OpenClash/Nikki/PassWall/HomeProxy/SSR-Plus,
  AdGuardHome/SmartDNS/MosDNS, FRP, Docker, and DiskMan/Mounts.
endef

define Package/luci-theme-winbox-addon-lede/install
	$(INSTALL_DIR) $(1)
	if [ -d "$(CURDIR)/addons/lede/htdocs" ]; then \
		$(INSTALL_DIR) $(1)/www; \
		$(CP) "$(CURDIR)/addons/lede/htdocs/." "$(1)/www/"; \
	fi
	if [ -d "$(CURDIR)/addons/lede/root" ]; then \
		$(CP) "$(CURDIR)/addons/lede/root/." "$(1)/"; \
	fi
	for d in etc/uci-defaults etc/init.d usr/libexec sbin bin; do \
		if [ -d "$(1)/$$d" ]; then \
			find "$(1)/$$d" -type f -exec chmod 0755 {} +; \
		fi; \
	done
endef

define Package/luci-theme-winbox-addon-lede/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

define Package/luci-theme-winbox-addon-lede/postrm
#!/bin/sh
case "$$1" in *upgrade*) exit 0 ;; esac
[ -n "$${IPKG_INSTROOT}" ] && exit 0
d="/www/luci-static/resources/winbox/addons"
out="/www/luci-static/resources/winbox/addons.json"
if [ -d "$$d" ]; then
	list=""
	for f in "$$d"/*.js; do
		[ -f "$$f" ] || continue
		n=$$(basename "$$f" .js)
		list="$${list:+$${list},}\"$${n}\""
	done
	printf '[%s]\n' "$$list" > "$$out"
else
	rm -f "$$out"
fi
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
endef

# ---------------------------------------------------------------------------
# Meta-package: All WinBox Theme Addons
# ---------------------------------------------------------------------------

define Package/luci-theme-winbox-addons
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=4. Themes
  TITLE:=WinBox Theme Addons Bundle (iStore + ZWRT + PonWrt + LEDE)
  DEPENDS:=+luci-theme-winbox-addon-istore +luci-theme-winbox-addon-zwrt +luci-theme-winbox-addon-ponwrt +luci-theme-winbox-addon-lede
  PKGARCH:=all
endef

define Package/luci-theme-winbox-addons/description
  Meta-package that installs all official luci-theme-winbox native addon suites
  (iStore, ZWRT, PonWrt, and LEDE/ImmortalWrt).
endef

define Package/luci-theme-winbox-addons/install
	$(INSTALL_DIR) $(1)
endef

$(eval $(call BuildPackage,luci-theme-winbox-legacy))
$(eval $(call BuildPackage,luci-theme-winbox-addon-istore))
$(eval $(call BuildPackage,luci-theme-winbox-addon-zwrt))
$(eval $(call BuildPackage,luci-theme-winbox-addon-ponwrt))
$(eval $(call BuildPackage,luci-theme-winbox-addon-lede))
$(eval $(call BuildPackage,luci-theme-winbox-addons))

# call BuildPackage - OpenWrt buildroot signature
