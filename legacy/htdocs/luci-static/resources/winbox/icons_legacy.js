'use strict';
'require baseclass';
'require winbox.icons as icm';

/*
 * WinBox 3.43 Exact 1:1 Legacy Icon Pack for luci-theme-winbox-legacy.
 * Toolbar, control, arrow & disabled 3D embossed icons are extracted directly
 * from WinBox 3.43 PE BITMAP resources with Win10 SysColor palette remapping
 * (0x0043b1e8) and crispEdges pixel-run paths.
 * Overrides every key in winbox.icons (91 BIG + 97 SMALL) via setPack().
 * SPDX-License-Identifier: Apache-2.0
 */

const s = (body) => '<svg viewBox="0 0 16 16">' + body + '</svg>';
const px = (body) => '<svg viewBox="0 0 16 16"><g shape-rendering="crispEdges">' + body + '</g></svg>';
const dual = (act, dis) => '<svg viewBox="0 0 16 16"><g class="act" shape-rendering="crispEdges">' + act + '</g><g class="dis" shape-rendering="crispEdges">' + dis + '</g></svg>';

/* Exact extracted WinBox 3.43 PE BITMAP resources (16x16, Win10 SysColor palette remapped) */
const BMP_0300 = px("<path fill=\"#A0A0A0\" d=\"M4 4h8v1h-8zM4 5h2v1h-2zM5 6h1v1h-1zM5 7h2v1h-2zM6 8h1v1h-1zM6 9h2v1h-2zM7 10h1v1h-1z\"/><path fill=\"#FFF\" d=\"M10 5h2v1h-2zM10 6h1v1h-1zM9 7h2v1h-2zM9 8h1v1h-1zM8 9h2v1h-2zM8 10h1v1h-1z\"/>");
const BMP_0301 = px("<path fill=\"#A0A0A0\" d=\"M7 4h1v1h-1zM6 5h2v1h-2zM6 6h1v1h-1zM5 7h2v1h-2zM5 8h1v1h-1zM4 9h2v1h-2z\"/><path fill=\"#FFF\" d=\"M8 4h1v1h-1zM8 5h2v1h-2zM9 6h1v1h-1zM9 7h2v1h-2zM10 8h1v1h-1zM10 9h2v1h-2zM4 10h8v1h-8z\"/>");
const BMP_0302 = px("<path fill=\"#CBCBCB\" d=\"M4 4h8v1h-8zM4 5h2v1h-2zM5 6h1v1h-1zM5 7h2v1h-2zM6 8h1v1h-1zM6 9h2v1h-2zM7 10h1v1h-1z\"/><path fill=\"#FAFAFA\" d=\"M10 5h2v1h-2zM10 6h1v1h-1zM9 7h2v1h-2zM9 8h1v1h-1zM8 9h2v1h-2zM8 10h1v1h-1z\"/>");
const BMP_0303 = px("<path fill=\"#CBCBCB\" d=\"M7 4h1v1h-1zM6 5h2v1h-2zM6 6h1v1h-1zM5 7h2v1h-2zM5 8h1v1h-1zM4 9h2v1h-2z\"/><path fill=\"#FAFAFA\" d=\"M8 4h1v1h-1zM8 5h2v1h-2zM9 6h1v1h-1zM9 7h2v1h-2zM10 8h1v1h-1zM10 9h2v1h-2zM4 10h8v1h-8z\"/>");
const BMP_0305 = px('<path fill="#FAF5EC" d="M0 0h16v16H0z"/><path fill="#A0A0A0" d="M0 0h1v1H0zM2 0h1v1H2zM4 0h1v1H4zM6 0h1v1H6zM8 0h1v1H8zM10 0h1v1H10zM12 0h1v1H12zM14 0h1v1H14zM1 1h1v1H1zM3 1h1v1H3zM5 1h1v1H5zM7 1h1v1H7zM9 1h1v1H9zM11 1h1v1H11zM13 1h1v1H13zM15 1h1v1H15z"/>');
const BMP_0323 = px("<path fill=\"#000\" d=\"M4 4h7v1h-7zM6 6h3v2h-3zM4 8h7v1h-7zM5 9h5v1h-5zM6 10h3v1h-3zM7 11h1v1h-1z\"/>");
const BMP_0325 = px("<path fill=\"#000\" d=\"M4 6h9v1h-9zM5 7h7v1h-7zM6 8h5v1h-5zM7 9h3v1h-3zM8 10h1v1h-1z\"/>");
const BMP_0326 = px("<path fill=\"#000\" d=\"M8 6h1v1h-1zM7 7h3v1h-3zM6 8h5v1h-5zM5 9h7v1h-7zM4 10h9v1h-9z\"/>");
const BMP_0329 = px("<path fill=\"#343434\" d=\"M7 4h2v3h-2zM4 7h8v2h-8zM7 9h2v3h-2z\"/>");
const BMP_0330 = px("<path fill=\"#343434\" d=\"M4 7h8v2h-8z\"/>");
const BMP_0331 = px("<path fill=\"#3E3E3E\" d=\"M0 0h15v1h-15zM0 1h1v13h-1zM14 1h1v13h-1zM4 4h2v1h-2zM9 4h2v1h-2zM4 5h3v1h-3zM8 5h3v1h-3zM5 6h5v1h-5zM6 7h3v1h-3zM5 8h5v1h-5zM4 9h3v1h-3zM8 9h3v1h-3zM4 10h2v1h-2zM9 10h2v1h-2zM0 14h15v1h-15z\"/><path fill=\"#FFF\" d=\"M1 1h13v1h-13zM1 2h1v12h-1z\"/><path fill=\"#EAE6EA\" d=\"M2 2h11v2h-11zM2 4h2v2h-2zM6 4h3v1h-3zM11 4h2v2h-2zM7 5h1v1h-1zM2 6h3v1h-3zM10 6h3v1h-3zM2 7h4v1h-4zM9 7h4v1h-4zM2 8h3v1h-3zM10 8h3v1h-3zM2 9h2v2h-2zM7 9h1v1h-1zM11 9h2v2h-2zM6 10h3v1h-3zM2 11h11v2h-11z\"/><path fill=\"#D5D7D5\" d=\"M13 2h1v11h-1zM2 13h12v1h-12z\"/>");
const BMP_0334 = px("<path fill=\"#000\" d=\"M7 5h2v1h-2zM6 6h4v1h-4zM5 7h6v1h-6zM4 8h8v1h-8zM6 9h4v2h-4z\"/>");
const BMP_0335 = px("<path fill=\"#000\" d=\"M6 5h4v2h-4zM4 7h8v1h-8zM5 8h6v1h-6zM6 9h4v1h-4zM7 10h2v1h-2z\"/>");
const BMP_0336 = px("<path fill=\"#000\" d=\"M8 4h1v1h-1zM7 5h2v1h-2zM6 6h5v1h-5zM5 7h6v2h-6zM6 9h5v1h-5zM7 10h2v1h-2zM8 11h1v1h-1z\"/>");
const BMP_0337 = px("<path fill=\"#000\" d=\"M7 4h1v1h-1zM7 5h2v1h-2zM5 6h5v1h-5zM5 7h6v2h-6zM5 9h5v1h-5zM7 10h2v1h-2zM7 11h1v1h-1z\"/>");
const BMP_0338 = px("<path fill=\"#3E3E3E\" d=\"M0 0h15v1h-15zM0 1h1v13h-1zM14 1h1v13h-1zM3 3h9v2h-9zM3 5h1v6h-1zM11 5h1v6h-1zM3 11h9v1h-9zM0 14h15v1h-15z\"/><path fill=\"#FFF\" d=\"M1 1h13v1h-13zM1 2h1v12h-1z\"/><path fill=\"#EAE6EA\" d=\"M2 2h11v1h-11zM2 3h1v9h-1zM12 3h1v9h-1zM4 5h7v6h-7zM2 12h11v1h-11z\"/><path fill=\"#D5D7D5\" d=\"M13 2h1v11h-1zM2 13h12v1h-12z\"/>");
const BMP_0341 = px("<path fill=\"#3E3E3E\" d=\"M0 0h15v1h-15zM0 1h1v13h-1zM14 1h1v13h-1zM3 3h9v1h-9zM3 4h1v2h-1zM11 4h1v7h-1zM3 6h7v1h-7zM3 7h1v4h-1zM9 7h1v4h-1zM3 11h9v1h-9zM0 14h15v1h-15z\"/><path fill=\"#FFF\" d=\"M1 1h13v1h-13zM1 2h1v12h-1zM4 7h5v1h-5zM8 8h1v3h-1z\"/><path fill=\"#EAE6EA\" d=\"M2 2h11v1h-11zM2 3h1v9h-1zM12 3h1v9h-1zM4 4h7v2h-7zM10 6h1v5h-1zM4 8h4v3h-4zM2 12h11v1h-11z\"/><path fill=\"#D5D7D5\" d=\"M13 2h1v11h-1zM2 13h12v1h-12z\"/>");
const BMP_0400 = px("<path fill=\"#878787\" d=\"M5 3h1v1h-1zM5 4h2v1h-2zM5 5h1v8h-1zM7 5h1v1h-1zM8 6h1v1h-1zM9 7h1v1h-1z\"/><path fill=\"#F9F9F9\" d=\"M6 5h1v1h-1zM6 6h2v1h-2zM6 7h3v1h-3zM6 8h4v1h-4zM6 9h3v1h-3zM6 10h2v1h-2zM6 11h1v1h-1z\"/><path fill=\"#FFF\" d=\"M10 8h1v1h-1zM9 9h1v1h-1zM8 10h1v1h-1zM7 11h1v1h-1zM6 12h1v1h-1zM5 13h1v1h-1z\"/>");
const BMP_0410 = dual("<path fill=\"#000\" d=\"M6 2h4v1h-4zM6 3h1v3h-1zM9 3h1v3h-1zM2 6h5v1h-5zM9 6h5v1h-5zM2 7h1v2h-1zM13 7h1v2h-1zM2 9h5v1h-5zM9 9h5v1h-5zM6 10h1v3h-1zM9 10h1v3h-1zM6 13h4v1h-4z\"/><path fill=\"#00F\" d=\"M7 3h2v4h-2zM3 7h10v2h-10zM7 9h2v4h-2z\"/>", "<path fill=\"#A0A0A0\" d=\"M6 2h4v1h-4zM6 3h1v3h-1zM9 3h1v3h-1zM2 6h5v1h-5zM9 6h5v1h-5zM2 7h1v2h-1zM13 7h1v2h-1zM2 9h5v1h-5zM9 9h5v1h-5zM6 10h1v3h-1zM9 10h1v3h-1zM6 13h4v1h-4z\"/><path fill=\"#FFF\" d=\"M7 3h2v1h-2zM10 3h1v3h-1zM7 4h1v3h-1zM3 7h5v1h-5zM10 7h3v1h-3zM14 7h1v3h-1zM3 8h1v1h-1zM3 10h3v1h-3zM7 10h1v3h-1zM10 10h5v1h-5zM10 11h1v3h-1zM7 14h4v1h-4z\"/>");
const BMP_0411 = dual("<path fill=\"#000\" d=\"M2 6h12v1h-12zM2 7h1v2h-1zM13 7h1v2h-1zM2 9h12v1h-12z\"/><path fill=\"#F00\" d=\"M3 7h10v2h-10z\"/>", "<path fill=\"#A0A0A0\" d=\"M2 6h12v1h-12zM2 7h1v2h-1zM13 7h1v2h-1zM2 9h12v1h-12z\"/><path fill=\"#FFF\" d=\"M3 7h10v1h-10zM14 7h1v3h-1zM3 8h1v1h-1zM3 10h12v1h-12z\"/>");
const BMP_0412 = dual("<path fill=\"#000\" d=\"M11 3h1v1h-1zM10 4h1v1h-1zM12 4h1v1h-1zM9 5h1v1h-1zM13 5h1v1h-1zM4 6h1v1h-1zM8 6h1v1h-1zM12 6h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM11 7h1v1h-1zM2 8h1v1h-1zM6 8h1v1h-1zM10 8h1v1h-1zM3 9h1v1h-1zM9 9h1v1h-1zM4 10h1v1h-1zM8 10h1v1h-1zM5 11h1v1h-1zM7 11h1v1h-1zM6 12h1v1h-1z\"/><path fill=\"#00F\" d=\"M11 4h1v1h-1zM10 5h3v1h-3zM9 6h3v1h-3zM4 7h1v1h-1zM8 7h3v1h-3zM3 8h3v1h-3zM7 8h3v1h-3zM4 9h5v1h-5zM5 10h3v1h-3zM6 11h1v1h-1z\"/>", "<path fill=\"#A0A0A0\" d=\"M11 3h1v1h-1zM10 4h1v1h-1zM12 4h1v1h-1zM9 5h1v1h-1zM13 5h1v1h-1zM4 6h1v1h-1zM8 6h1v1h-1zM12 6h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM11 7h1v1h-1zM2 8h1v1h-1zM6 8h1v1h-1zM10 8h1v1h-1zM3 9h1v1h-1zM9 9h1v1h-1zM4 10h1v1h-1zM8 10h1v1h-1zM5 11h1v1h-1zM7 11h1v1h-1zM6 12h1v1h-1z\"/><path fill=\"#FFF\" d=\"M12 3h1v1h-1zM11 4h1v1h-1zM13 4h1v1h-1zM10 5h1v1h-1zM14 5h1v1h-1zM5 6h1v1h-1zM9 6h1v1h-1zM13 6h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM8 7h1v1h-1zM12 7h1v1h-1zM3 8h1v1h-1zM7 8h1v1h-1zM11 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM5 10h1v1h-1zM9 10h1v1h-1zM6 11h1v1h-1zM8 11h1v1h-1zM7 12h1v1h-1z\"/>");
const BMP_0413 = dual("<path fill=\"#000\" d=\"M4 3h1v1h-1zM10 3h1v1h-1zM3 4h1v1h-1zM5 4h1v1h-1zM9 4h1v1h-1zM11 4h1v1h-1zM2 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM12 5h1v1h-1zM3 6h1v1h-1zM7 6h1v1h-1zM11 6h1v1h-1zM4 7h1v1h-1zM10 7h1v1h-1zM5 8h1v1h-1zM9 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM3 10h1v1h-1zM7 10h1v1h-1zM11 10h1v1h-1zM2 11h1v1h-1zM6 11h1v1h-1zM8 11h1v1h-1zM12 11h1v1h-1zM3 12h1v1h-1zM5 12h1v1h-1zM9 12h1v1h-1zM11 12h1v1h-1zM4 13h1v1h-1zM10 13h1v1h-1z\"/><path fill=\"#F00\" d=\"M4 4h1v1h-1zM10 4h1v1h-1zM3 5h3v1h-3zM9 5h3v1h-3zM4 6h3v1h-3zM8 6h3v1h-3zM5 7h5v1h-5zM6 8h3v1h-3zM5 9h5v1h-5zM4 10h3v1h-3zM8 10h3v1h-3zM3 11h3v1h-3zM9 11h3v1h-3zM4 12h1v1h-1zM10 12h1v1h-1z\"/>", "<path fill=\"#A0A0A0\" d=\"M4 3h1v1h-1zM10 3h1v1h-1zM3 4h1v1h-1zM5 4h1v1h-1zM9 4h1v1h-1zM11 4h1v1h-1zM2 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM12 5h1v1h-1zM3 6h1v1h-1zM7 6h1v1h-1zM11 6h1v1h-1zM4 7h1v1h-1zM10 7h1v1h-1zM5 8h1v1h-1zM9 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM3 10h1v1h-1zM7 10h1v1h-1zM11 10h1v1h-1zM2 11h1v1h-1zM6 11h1v1h-1zM8 11h1v1h-1zM12 11h1v1h-1zM3 12h1v1h-1zM5 12h1v1h-1zM9 12h1v1h-1zM11 12h1v1h-1zM4 13h1v1h-1zM10 13h1v1h-1z\"/><path fill=\"#FFF\" d=\"M5 3h1v1h-1zM11 3h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM10 4h1v1h-1zM12 4h1v1h-1zM3 5h1v1h-1zM7 5h1v1h-1zM9 5h1v1h-1zM13 5h1v1h-1zM4 6h1v1h-1zM8 6h1v1h-1zM12 6h1v1h-1zM5 7h1v1h-1zM11 7h1v1h-1zM6 8h1v1h-1zM10 8h1v1h-1zM5 9h1v1h-1zM11 9h1v1h-1zM4 10h1v1h-1zM8 10h1v1h-1zM12 10h1v1h-1zM3 11h1v1h-1zM7 11h1v1h-1zM9 11h1v1h-1zM13 11h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM10 12h1v1h-1zM12 12h1v1h-1zM5 13h1v1h-1zM11 13h1v1h-1z\"/>");
const BMP_0414 = dual("<path fill=\"#000\" d=\"M4 3h10v1h-10zM3 4h2v1h-2zM13 4h1v8h-1zM2 5h1v1h-1zM4 5h1v1h-1zM1 6h4v1h-4zM1 7h1v5h-1zM1 12h13v1h-13z\"/><path fill=\"#FF0\" d=\"M5 4h8v1h-8zM3 5h1v1h-1zM5 5h2v1h-2zM8 5h1v1h-1zM11 5h2v1h-2zM5 6h8v1h-8zM2 7h1v1h-1zM6 7h1v1h-1zM9 7h1v1h-1zM12 7h1v1h-1zM2 8h11v4h-11z\"/><path fill=\"#E3E3E3\" d=\"M7 5h1v1h-1zM9 5h2v1h-2zM3 7h3v1h-3zM7 7h2v1h-2zM10 7h2v1h-2z\"/>", "<path fill=\"#878787\" d=\"M4 3h10v1h-10zM3 4h2v1h-2zM13 4h1v8h-1zM2 5h1v1h-1zM4 5h1v1h-1zM1 6h4v1h-4zM1 7h1v5h-1zM1 12h13v1h-13z\"/><path fill=\"#FFF\" d=\"M5 4h8v1h-8zM14 4h1v9h-1zM3 5h1v1h-1zM5 5h1v2h-1zM7 6h1v1h-1zM9 6h2v1h-2zM2 7h4v1h-4zM2 8h1v4h-1zM7 8h2v1h-2zM10 8h2v1h-2zM2 13h13v1h-13z\"/><path fill=\"#A0A0A0\" d=\"M7 5h1v1h-1zM9 5h2v1h-2zM7 7h2v1h-2zM10 7h2v1h-2z\"/>");
const BMP_0415 = dual("<path fill=\"#000\" d=\"M2 2h12v1h-12zM2 3h1v1h-1zM13 3h1v1h-1zM3 4h1v1h-1zM12 4h1v1h-1zM4 5h1v1h-1zM11 5h1v1h-1zM5 6h1v1h-1zM10 6h1v1h-1zM6 7h1v7h-1zM9 7h1v7h-1zM6 14h3v1h-3z\"/><path fill=\"#F2F8FF\" d=\"M3 3h1v1h-1zM4 4h1v1h-1zM5 5h1v1h-1zM6 6h1v1h-1z\"/><path fill=\"#EBF2FF\" d=\"M4 3h1v1h-1z\"/><path fill=\"#E1EAFF\" d=\"M5 3h1v1h-1z\"/><path fill=\"#D8E1FB\" d=\"M6 3h1v1h-1z\"/><path fill=\"#CDD9F8\" d=\"M7 3h1v1h-1z\"/><path fill=\"#C4D1F3\" d=\"M8 3h1v1h-1z\"/><path fill=\"#BAC8F0\" d=\"M9 3h1v1h-1z\"/><path fill=\"#B1C0EB\" d=\"M10 3h1v1h-1z\"/><path fill=\"#A7B9E7\" d=\"M11 3h1v1h-1z\"/><path fill=\"#9EB1E3\" d=\"M12 3h1v1h-1z\"/><path fill=\"#E6EDFF\" d=\"M5 4h1v1h-1z\"/><path fill=\"#93A7DE\" d=\"M6 4h4v1h-4zM7 5h2v1h-2zM7 6h1v1h-1z\"/><path fill=\"#96A9DF\" d=\"M10 4h1v1h-1zM9 5h1v1h-1zM8 6h1v1h-1z\"/><path fill=\"#7180AA\" d=\"M11 4h1v1h-1zM10 5h1v1h-1zM9 6h1v1h-1zM8 12h1v2h-1z\"/><path fill=\"#E4ECFF\" d=\"M6 5h1v1h-1z\"/><path fill=\"#91A5DD\" d=\"M8 7h1v5h-1z\"/><path fill=\"#CBDAFF\" d=\"M7 7h1v7h-1z\"/>", "<path fill=\"#A0A0A0\" d=\"M2 2h12v2h-12zM3 4h10v1h-10zM4 5h8v1h-8zM5 6h6v1h-6zM6 7h4v7h-4zM6 14h3v1h-3z\"/><path fill=\"#FFF\" d=\"M14 3h1v1h-1zM13 4h2v1h-2zM12 5h2v1h-2zM11 6h2v1h-2zM10 7h2v1h-2zM10 8h1v6h-1zM9 14h2v1h-2zM7 15h3v1h-3z\"/>");
const BMP_0416 = dual("<path fill=\"#000097\" d=\"M7 3h3v1h-3zM2 4h1v1h-1zM6 4h1v1h-1zM10 4h1v1h-1zM2 5h2v1h-2zM5 5h1v1h-1zM11 5h1v1h-1zM2 6h3v1h-3zM12 6h1v3h-1zM2 7h4v1h-4zM2 8h5v1h-5zM11 9h1v1h-1zM10 10h1v1h-1zM8 11h2v1h-2z\"/>", "<path fill=\"#A0A0A0\" d=\"M7 3h3v1h-3zM2 4h1v1h-1zM6 4h1v1h-1zM10 4h1v1h-1zM2 5h2v1h-2zM5 5h1v1h-1zM11 5h1v1h-1zM2 6h3v1h-3zM12 6h1v3h-1zM2 7h4v1h-4zM2 8h5v1h-5zM11 9h1v1h-1zM10 10h1v1h-1zM8 11h2v1h-2z\"/><path fill=\"#FFF\" d=\"M8 4h2v1h-2zM7 5h1v1h-1zM6 6h1v1h-1zM13 7h1v3h-1zM3 9h5v1h-5zM12 10h1v1h-1zM11 11h1v1h-1zM9 12h2v1h-2z\"/>");
const BMP_0417 = dual("<path fill=\"#000097\" d=\"M5 3h3v1h-3zM4 4h1v1h-1zM8 4h1v1h-1zM12 4h1v1h-1zM3 5h1v1h-1zM9 5h1v1h-1zM11 5h2v1h-2zM2 6h1v3h-1zM10 6h3v1h-3zM9 7h4v1h-4zM8 8h5v1h-5zM3 9h1v1h-1zM4 10h1v1h-1zM5 11h2v1h-2z\"/>", "<path fill=\"#A0A0A0\" d=\"M5 3h3v1h-3zM4 4h1v1h-1zM8 4h1v1h-1zM12 4h1v1h-1zM3 5h1v1h-1zM9 5h1v1h-1zM11 5h2v1h-2zM2 6h1v3h-1zM10 6h3v1h-3zM9 7h4v1h-4zM8 8h5v1h-5zM3 9h1v1h-1zM4 10h1v1h-1zM5 11h2v1h-2z\"/><path fill=\"#FFF\" d=\"M6 4h2v1h-2zM5 5h1v1h-1zM13 5h1v4h-1zM4 6h1v1h-1zM3 7h1v2h-1zM9 9h5v1h-5zM6 12h2v1h-2z\"/>");
const BMP_0418 = dual("<path fill=\"#5B5B5B\" d=\"M2 2h8v1h-8zM2 3h1v9h-1zM10 3h1v1h-1zM2 12h3v1h-3z\"/><path fill=\"#FFF\" d=\"M3 3h7v1h-7zM3 4h1v1h-1zM3 5h2v1h-2zM6 5h4v2h-4zM3 6h1v1h-1zM11 6h1v1h-1zM3 7h2v1h-2zM6 7h1v1h-1zM9 7h1v1h-1zM3 8h1v1h-1zM6 8h7v1h-7zM3 9h2v3h-2zM6 9h1v1h-1zM12 9h1v1h-1zM6 10h7v1h-7zM6 11h1v1h-1zM12 11h1v1h-1zM6 12h7v2h-7z\"/><path fill=\"#A0A0A0\" d=\"M4 4h1v1h-1zM4 6h1v1h-1zM4 8h1v1h-1z\"/><path fill=\"#2E3D89\" d=\"M5 4h6v1h-6zM5 5h1v9h-1zM11 5h1v1h-1zM12 6h1v1h-1zM13 7h1v7h-1zM5 14h9v1h-9z\"/><path fill=\"#3B4FB0\" d=\"M10 5h1v2h-1zM10 7h3v1h-3z\"/><path fill=\"#7385DA\" d=\"M7 7h2v1h-2zM7 9h5v1h-5zM7 11h5v1h-5z\"/>", "<path fill=\"#A0A0A0\" d=\"M2 2h8v1h-8zM2 3h1v9h-1zM10 3h1v1h-1zM4 4h7v1h-7zM5 5h1v1h-1zM10 5h2v1h-2zM4 6h2v1h-2zM10 6h1v1h-1zM12 6h1v1h-1zM5 7h1v1h-1zM7 7h2v1h-2zM10 7h4v1h-4zM4 8h2v1h-2zM13 8h1v6h-1zM5 9h1v3h-1zM7 9h5v1h-5zM7 11h5v1h-5zM2 12h4v1h-4zM5 13h1v1h-1zM5 14h9v1h-9z\"/><path fill=\"#FFF\" d=\"M3 3h7v1h-7zM3 4h1v8h-1zM6 5h4v1h-4zM6 6h1v8h-1zM14 8h1v7h-1zM3 13h2v1h-2zM6 15h9v1h-9z\"/>");
const BMP_0419 = dual("<path fill=\"#7F6A3C\" d=\"M6 2h3v1h-3zM5 3h1v2h-1zM9 3h1v2h-1zM7 4h1v1h-1zM4 5h1v1h-1zM10 5h1v1h-1zM4 6h7v1h-7z\"/><path fill=\"#725E53\" d=\"M3 3h2v1h-2zM10 3h2v1h-2zM2 4h1v9h-1z\"/><path fill=\"#FFFAA6\" d=\"M6 3h3v1h-3zM6 4h1v1h-1zM5 5h2v1h-2z\"/><path fill=\"#B4966D\" d=\"M3 4h2v1h-2zM10 4h2v1h-2zM3 5h1v2h-1zM11 5h1v2h-1zM3 7h9v1h-9zM3 8h4v5h-4z\"/><path fill=\"#FFEC9D\" d=\"M8 4h1v1h-1zM7 5h3v1h-3z\"/><path fill=\"#605046\" d=\"M12 4h1v4h-1zM3 13h4v1h-4z\"/><path fill=\"#5B5B5B\" d=\"M7 8h6v1h-6zM7 9h1v5h-1zM13 9h1v1h-1zM14 10h1v4h-1zM7 14h8v1h-8z\"/><path fill=\"#FFF\" d=\"M8 9h4v1h-4zM8 10h1v1h-1zM11 10h1v1h-1zM8 11h6v1h-6zM8 12h1v1h-1zM13 12h1v1h-1zM8 13h6v1h-6z\"/><path fill=\"#858585\" d=\"M12 9h1v1h-1zM12 10h2v1h-2z\"/><path fill=\"#B9B9B9\" d=\"M9 10h2v1h-2zM9 12h4v1h-4z\"/>", "<path fill=\"#A0A0A0\" d=\"M6 2h3v1h-3zM3 3h9v1h-9zM2 4h11v5h-11zM2 9h12v1h-12zM2 10h13v3h-13zM3 13h12v1h-12zM7 14h8v1h-8z\"/><path fill=\"#FFF\" d=\"M13 5h1v4h-1zM15 11h1v4h-1zM4 14h3v1h-3zM8 15h8v1h-8z\"/>");
const BMP_0420 = dual("<path fill=\"#A1A1A1\" d=\"M8 1h1v1h-1zM7 2h1v1h-1zM6 3h1v1h-1zM5 4h1v1h-1zM4 5h1v1h-1zM3 6h1v1h-1zM3 8h1v1h-1zM4 9h1v1h-1zM5 10h1v1h-1zM6 11h1v1h-1zM7 12h1v1h-1zM8 13h1v1h-1z\"/><path fill=\"#000\" d=\"M9 1h1v1h-1zM8 2h2v1h-2zM7 3h1v1h-1zM9 3h1v1h-1zM6 4h1v1h-1zM9 4h4v1h-4zM5 5h1v1h-1zM12 5h1v5h-1zM4 6h1v1h-1zM3 7h1v1h-1zM4 8h1v1h-1zM5 9h1v1h-1zM6 10h1v1h-1zM9 10h4v1h-4zM7 11h1v1h-1zM9 11h1v1h-1zM8 12h2v1h-2zM9 13h1v1h-1z\"/><path fill=\"#6C6CFF\" d=\"M8 3h1v1h-1zM7 4h2v1h-2zM6 5h6v1h-6zM5 6h7v1h-7z\"/><path fill=\"#0000B4\" d=\"M4 7h8v1h-8zM5 8h7v1h-7zM6 9h6v1h-6zM7 10h2v1h-2zM8 11h1v1h-1z\"/>", "<path fill=\"#A0A0A0\" d=\"M8 1h2v1h-2zM7 2h3v1h-3zM6 3h4v1h-4zM5 4h8v1h-8zM4 5h9v1h-9zM3 6h10v3h-10zM4 9h9v1h-9zM5 10h8v1h-8zM6 11h4v1h-4zM7 12h3v1h-3zM8 13h2v1h-2z\"/><path fill=\"#FFF\" d=\"M10 2h1v2h-1zM13 5h1v6h-1zM10 11h4v1h-4zM10 12h1v2h-1zM9 14h2v1h-2z\"/>");
const BMP_0421 = dual("<path fill=\"#000\" d=\"M6 1h1v1h-1zM6 2h2v1h-2zM6 3h1v1h-1zM8 3h1v1h-1zM3 4h4v1h-4zM9 4h1v1h-1zM3 5h1v5h-1zM10 5h1v1h-1zM11 6h1v1h-1zM12 7h1v1h-1zM11 8h1v1h-1zM10 9h1v1h-1zM3 10h4v1h-4zM9 10h1v1h-1zM6 11h1v1h-1zM8 11h1v1h-1zM6 12h2v1h-2zM6 13h1v1h-1z\"/><path fill=\"#A1A1A1\" d=\"M7 1h1v1h-1zM8 2h1v1h-1zM9 3h1v1h-1zM10 4h1v1h-1zM11 5h1v1h-1zM12 6h1v1h-1zM12 8h1v1h-1zM11 9h1v1h-1zM10 10h1v1h-1zM9 11h1v1h-1zM8 12h1v1h-1zM7 13h1v1h-1z\"/><path fill=\"#6C6CFF\" d=\"M7 3h1v1h-1zM7 4h2v1h-2zM4 5h6v1h-6zM4 6h7v1h-7z\"/><path fill=\"#0000B4\" d=\"M4 7h8v1h-8zM4 8h7v1h-7zM4 9h6v1h-6zM7 10h2v1h-2zM7 11h1v1h-1z\"/>", "<path fill=\"#A0A0A0\" d=\"M6 1h2v1h-2zM6 2h3v1h-3zM6 3h4v1h-4zM3 4h8v1h-8zM3 5h9v1h-9zM3 6h10v3h-10zM3 9h9v1h-9zM3 10h8v1h-8zM6 11h4v1h-4zM6 12h3v1h-3zM6 13h2v1h-2z\"/><path fill=\"#FFF\" d=\"M13 7h1v2h-1zM12 9h2v1h-2zM11 10h2v1h-2zM4 11h2v1h-2zM10 11h2v1h-2zM9 12h2v1h-2zM8 13h2v1h-2zM7 14h2v1h-2z\"/>");
const BMP_0440 = dual("<path fill=\"#000\" d=\"M6 4h2v5h-2zM6 10h2v2h-2z\"/>", "<path fill=\"#A0A0A0\" d=\"M6 4h2v5h-2zM6 10h2v2h-2z\"/>");
const BMP_0444 = px("<path fill=\"#000\" d=\"M8 2h1v1h-1zM7 3h3v1h-3zM6 4h5v1h-5zM5 5h7v1h-7zM4 6h9v1h-9zM4 9h9v1h-9zM5 10h7v1h-7zM6 11h5v1h-5zM7 12h3v1h-3zM8 13h1v1h-1z\"/>");
const BMP_0445 = px("<path fill=\"#919991\" d=\"M8 3h1v1h-1zM7 4h3v1h-3zM6 5h5v1h-5zM5 6h7v1h-7zM4 7h9v1h-9z\"/><path fill=\"#000\" d=\"M4 10h9v1h-9zM5 11h7v1h-7zM6 12h5v1h-5zM7 13h3v1h-3zM8 14h1v1h-1z\"/>");
const BMP_0446 = px("<path fill=\"#000\" d=\"M8 3h1v1h-1zM7 4h3v1h-3zM6 5h5v1h-5zM5 6h7v1h-7zM4 7h9v1h-9z\"/><path fill=\"#919991\" d=\"M4 10h9v1h-9zM5 11h7v1h-7zM6 12h5v1h-5zM7 13h3v1h-3zM8 14h1v1h-1z\"/>");
const BMP_0447 = px("<path fill=\"#000\" d=\"M4 6h9v1h-9zM5 7h7v1h-7zM6 8h5v1h-5zM7 9h3v1h-3zM8 10h1v1h-1z\"/>");
const BMP_0448 = px("<path fill=\"#000\" d=\"M8 6h1v1h-1zM7 7h3v1h-3zM6 8h5v1h-5zM5 9h7v1h-7zM4 10h9v1h-9z\"/>");
const BMP_0449 = px("<path fill=\"#919991\" d=\"M8 3h1v1h-1zM7 4h3v1h-3zM6 5h5v1h-5zM5 6h7v1h-7zM4 7h9v1h-9zM4 10h9v1h-9zM5 11h7v1h-7zM6 12h5v1h-5zM7 13h3v1h-3zM8 14h1v1h-1z\"/>");

/* Crisp 16x16 Win32 / RouterOS sidebar & domain icons */
const GLOBE = (c1, c2, badge) => s(
	'<circle cx="8" cy="8" r="6.5" fill="' + c1 + '" stroke="#000" stroke-width="1"/>' +
	'<path d="M2 8h12M8 1.5c2.2 1.8 3.2 4.1 3.2 6.5S10.2 12.7 8 14.5C5.8 12.7 4.8 10.4 4.8 8S5.8 3.3 8 1.5z" fill="none" stroke="' + c2 + '" stroke-width="1"/>' +
	'<ellipse cx="6" cy="4.6" rx="2.2" ry="1.1" fill="#FFF" fill-opacity="0.5"/>' +
	(badge || '')
);

const DOC = (extra) => px(
	'<path d="M2 1h8l4 4v10H2z" fill="#000"/>' +
	'<path d="M3 2h6v4h4v8H3z" fill="#FFF"/>' +
	'<path d="M10 2h1v1h1v1h1v1h-3z" fill="#D8DCE8"/>' +
	(extra || '')
);

const FOLDER = (extra) => px(
	'<path d="M1 3h5l2 2h7v9H1z" fill="#5A4000"/>' +
	'<path d="M2 4h4l1 1H2z" fill="#FFE870"/>' +
	'<path d="M2 6h12v7H2z" fill="#FFD038"/>' +
	'<path d="M2 6h12v1H2z" fill="#FFF4B0"/>' +
	'<path d="M2 12h12v1H2z" fill="#C89818"/>' +
	(extra || '')
);

const SHIELD = (c1, extra) => s(
	'<path d="M8 1.5c2.2 1.1 4.4 1.5 6 1.5v4.8c0 3.4-2.3 5.7-6 7-3.7-1.3-6-3.6-6-7V3c1.6 0 3.8-.4 6-1.5z" fill="' + c1 + '" stroke="#000" stroke-width="1"/>' +
	'<path d="M8 2.6c1.6.8 3.3 1.2 4.8 1.3v3.8c0 2.6-1.7 4.4-4.8 5.6V2.6z" fill="#FFF" fill-opacity="0.25"/>' +
	(extra || '')
);

const GEAR = (c1, c2) => s(
	'<path d="M6.7 1.3h2.6l.5 1.8c.5.2 1 .4 1.4.8l1.7-.7 1.8 1.8-.7 1.7c.3.4.6.9.8 1.4l1.8.5v2.6l-1.8.5c-.2.5-.4 1-.8 1.4l.7 1.7-1.8 1.8-1.7-.7c-.4.3-.9.6-1.4.8l-.5 1.8H6.7l-.5-1.8c-.5-.2-1-.4-1.4-.8l-1.7.7-1.8-1.8.7-1.7c-.3-.4-.6-.9-.8-1.4l-1.8-.5V6.7l1.8-.5c.2-.5.4-1 .8-1.4l-.7-1.7 1.8-1.8 1.7.7c.4-.3.9-.6 1.4-.8z" transform="scale(0.84) translate(1.5,1.5)" fill="' + c1 + '" stroke="#000" stroke-width="1.1"/>' +
	'<circle cx="8" cy="8" r="2.6" fill="' + c2 + '" stroke="#000" stroke-width="1"/>'
);

const MON = (screen, extra) => px(
	'<path d="M1 2h14v10H1z" fill="#000"/>' +
	'<path d="M2 3h12v8H2z" fill="#C8D0DC"/>' +
	'<path d="M3 4h10v6H3z" fill="' + screen + '"/>' +
	'<path d="M6 12h4v2H6zM4 13h8v2H4z" fill="#000"/>' +
	'<path d="M7 12h2v1H7zM5 14h6v1H5z" fill="#A0A8B8"/>' +
	(extra || '')
);

const NIC = px(
	'<path d="M1 3h14v9H1z" fill="#000"/>' +
	'<path d="M2 4h12v7H2z" fill="#2A9848"/>' +
	'<path d="M2 4h12v1H2z" fill="#58C870"/>' +
	'<path d="M3 5h5v4H3z" fill="#000"/>' +
	'<path d="M4 6h3v2H4z" fill="#384048"/>' +
	'<path d="M10 5h3v2h-3z" fill="#E8E8F0"/>' +
	'<path d="M3 12h2v2H3zM7 12h2v2H7zM11 12h2v2h-2z" fill="#504000"/>' +
	'<path d="M3 12h1v1H3zM7 12h1v1H7zM11 12h1v1h-1z" fill="#F8D030"/>'
);

const WIFI = s(
	'<path d="M1.8 6.4a9.2 9.2 0 0 1 12.4 0" fill="none" stroke="#1860C8" stroke-width="1.8" stroke-linecap="round"/>' +
	'<path d="M4.2 9.2a5.8 5.8 0 0 1 7.6 0" fill="none" stroke="#2898E8" stroke-width="1.8" stroke-linecap="round"/>' +
	'<path d="M6.4 11.8a2.6 2.6 0 0 1 3.2 0" fill="none" stroke="#004098" stroke-width="1.7" stroke-linecap="round"/>' +
	'<circle cx="8" cy="13.8" r="1.4" fill="#003080" stroke="#000" stroke-width="0.7"/>'
);

const BRIDGE = px(
	'<path d="M1 11h14v3H1z" fill="#185088"/>' +
	'<path d="M2 12h12v1H2z" fill="#48B0F0"/>' +
	'<path d="M1 5h14v3h-2v3h-3V9H6v2H3V8H1z" fill="#000"/>' +
	'<path d="M2 6h12v1h-2v3h-1V8H5v2H4V7H2z" fill="#289898"/>' +
	'<path d="M2 6h12v1H2z" fill="#88E0D8"/>'
);

const FIREWALL = px(
	'<path d="M1 3h14v10H1z" fill="#000"/>' +
	'<path d="M2 4h12v8H2z" fill="#C84828"/>' +
	'<path d="M2 6h12v1H2zM2 9h12v1H2zM6 4h1v2H6zM10 4h1v2h-1zM4 7h1v2H4zM8 7h1v2H8zM12 7h1v2h-1zM6 10h1v2H6zM10 10h1v2h-1z" fill="#F0D8C8"/>' +
	'<path d="M7 5h1v1h1v2h1v1h1v3h-1v1H6v-1H5V9h1V7h1z" fill="#801800"/>' +
	'<path d="M7 6h1v2h1v1h1v3H6V9h1V7z" fill="#FF9800"/>' +
	'<path d="M7 9h2v3H7z" fill="#FFFF40"/>'
);

const TERMINAL = px(
	'<path d="M1 2h14v12H1z" fill="#000"/>' +
	'<path d="M2 3h12v2H2z" fill="#4D50CC"/>' +
	'<path d="M2 5h12v8H2z" fill="#101820"/>' +
	'<path d="M4 7h1v1H4zM5 8h1v1H5zM6 9h1v1H6zM5 10h1v1H5zM4 11h1v1H4zM8 11h4v1H8z" fill="#30E840"/>'
);

const LOG_ICON = px(
	'<path d="M2 2h12v13H2z" fill="#000"/>' +
	'<path d="M3 3h10v2H3z" fill="#4D50CC"/>' +
	'<path d="M3 5h10v9H3z" fill="#FFF"/>' +
	'<path d="M5 1h1v2H5zM8 1h1v2H8zM11 1h1v2h-1z" fill="#404040"/>' +
	'<path d="M4 7h8v1H4zM4 9h8v1H4zM4 11h5v1H4z" fill="#3060B0"/>'
);

const TOOLS = s(
	'<path d="M11.2 2a3.6 3.6 0 0 0-4.2 4.5L2.3 11.2a1.6 1.6 0 0 0 0 2.3l.2.2a1.6 1.6 0 0 0 2.3 0l4.7-4.7A3.6 3.6 0 0 0 14 4.8l-2.1 2.1-2-.7-.7-2z" fill="#D0D8E4" stroke="#000" stroke-width="1"/>' +
	'<path d="M2.6 11.8l1.6 1.6 3.2-3.2-1.6-1.6z" fill="#D82820" stroke="#000" stroke-width="0.7"/>'
);

const PARTITION = s(
	'<path d="M7.5 8.5V2.2a6.3 6.3 0 1 0 6.3 6.3z" fill="#3880E0" stroke="#000" stroke-width="0.9"/>' +
	'<path d="M7.5 8.5l4.4 4.4A6.3 6.3 0 0 1 2 11.5z" fill="#F0C828" stroke="#000" stroke-width="0.9"/>' +
	'<path d="M9 7V1.3A5.7 5.7 0 0 1 14.7 7z" fill="#E03828" stroke="#000" stroke-width="0.9"/>'
);

const WG_ICON = SHIELD('#6898D8',
	'<path d="M4.8 6.4l1.3 4.2 1.9-3.6 1.9 3.6 1.3-4.2" fill="none" stroke="#901018" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
);

const VPN_ICON = SHIELD('#5890D8',
	'<rect x="5.5" y="7.2" width="5" height="4.2" fill="#F0C830" stroke="#000" stroke-width="0.8"/>' +
	'<path d="M6.6 7.2V5.8a1.4 1.4 0 0 1 2.8 0v1.4" fill="none" stroke="#000" stroke-width="1"/>'
);

const IP_ICON = GLOBE('#3888E8', '#A8DCFF',
	'<rect x="6.5" y="8.2" width="8.5" height="6.5" fill="#FFE048" stroke="#000" stroke-width="0.9"/>' +
	'<path d="M8.5 9.8v3.4M10.8 13.2V9.8h1.5a1.1 1.1 0 0 1 0 2.1h-1.5" fill="none" stroke="#000080" stroke-width="1.1"/>'
);

const IPV6_ICON = GLOBE('#2898A8', '#A8F0F0',
	'<rect x="6.5" y="8.2" width="8.5" height="6.5" fill="#FFD838" stroke="#000" stroke-width="0.9"/>' +
	'<path d="M8.5 9.8v3.4M12.8 9.8h-1.6v3.4h2v-1.7h-2" fill="none" stroke="#004060" stroke-width="1.1"/>'
);

const ROUTING = s(
	'<path d="M8 1.2 14.8 8 8 14.8 1.2 8z" fill="#FFF088" stroke="#000" stroke-width="1"/>' +
	'<path d="M4.6 5.2l6.2 6.2M8.2 11.4h2.6V8.8" fill="none" stroke="#0040B0" stroke-width="1.4"/>' +
	'<path d="M4.6 10.8l6.2-6.2M8.2 4.6h2.6v2.6" fill="none" stroke="#008020" stroke-width="1.4"/>'
);

const SWITCH_ICON = px(
	'<path d="M1 4h14v8H1z" fill="#000"/>' +
	'<path d="M2 5h12v6H2z" fill="#5888C8"/>' +
	'<path d="M3 6h7V5h1v1h1v1h-1v1h-1V7H3zM13 9H6V8H5v1H4v1h1v1h1v-1h7z" fill="#FFF"/>'
);

const PPP_ICON = px(
	'<path d="M1 2h8v6H1zM7 7h8v6H7z" fill="#000"/>' +
	'<path d="M2 3h6v4H2z" fill="#4898E8"/>' +
	'<path d="M8 8h6v4H8z" fill="#40B060"/>' +
	'<path d="M4 8h1v3h2v1H4zM11 4H9v1h2v2h1V4z" fill="#000"/>'
);

const FIBER_ICON = px(
	'<path d="M1 4h8v8H1z" fill="#000"/>' +
	'<path d="M2 5h6v6H2z" fill="#3880C8"/>' +
	'<path d="M9 6h3v4H9z" fill="#000"/>' +
	'<path d="M9 7h2v2H9z" fill="#E0C030"/>' +
	'<path d="M12 7h3v2h-3zM13 5h2v1h-2zM13 10h2v1h-2z" fill="#00C8FF"/>'
);

const MESH_ICON = s(
	'<path d="M8 3.5 3.5 8 8 12.5 12.5 8zM3.5 8h9" fill="none" stroke="#406080" stroke-width="1.2"/>' +
	'<circle cx="8" cy="3.5" r="2" fill="#3088E8" stroke="#000" stroke-width="0.9"/>' +
	'<circle cx="3.5" cy="8" r="2" fill="#38B058" stroke="#000" stroke-width="0.9"/>' +
	'<circle cx="12.5" cy="8" r="2" fill="#F0B828" stroke="#000" stroke-width="0.9"/>' +
	'<circle cx="8" cy="12.5" r="2" fill="#3088E8" stroke="#000" stroke-width="0.9"/>'
);

const ZT_ICON = s(
	'<circle cx="8" cy="8" r="6.5" fill="#F0A820" stroke="#000" stroke-width="1"/>' +
	'<path d="M4.2 4.5h7.6M8 4.5v7.5" fill="none" stroke="#000" stroke-width="1.5"/>' +
	'<circle cx="8" cy="9" r="2.8" fill="none" stroke="#FFF" stroke-width="1.3"/>'
);

const IPTV_ICON = MON('#2878D8',
	'<path d="M6 5h1v4H6zM7 6h2v2H7zM9 7h1v1H9z" fill="#FFE040"/>'
);

const STORE_ICON = px(
	'<path d="M5 3h6v2h-1V4H6v1H5z" fill="#404040"/>' +
	'<path d="M2 5h12v10H2z" fill="#000"/>' +
	'<path d="M3 6h10v8H3z" fill="#3888E0"/>' +
	'<path d="M5 7h2v2H5z" fill="#FFD838"/>' +
	'<path d="M9 7h2v2H9z" fill="#70E070"/>' +
	'<path d="M5 11h2v2H5z" fill="#FF8040"/>' +
	'<path d="M9 11h2v2H9z" fill="#FFF"/>'
);

const QUICKSET = s(
	'<path d="M2.2 13.8 10 6" fill="none" stroke="#503010" stroke-width="2" stroke-linecap="square"/>' +
	'<path d="M9.5 6.5 11.8 4.2" fill="none" stroke="#FFF" stroke-width="2"/>' +
	'<path d="M12.5 1.8v3.2M10.9 3.4h3.2M7 2v2.4M5.8 3.2h2.4M13 7.8v2.4M11.8 9h2.4" fill="none" stroke="#F0B000" stroke-width="1.3"/>'
);

const SUPOUT = DOC('<path d="M6 7h1v5H6zM7 8h1v3H7zM8 9h2v1H8z" fill="#209838"/>');

const BIG = {
	/* main menu - crisp classic WinBox 3.43 16x16 icons */
	home: s(
		'<path d="M2.5 8 8 3l5.5 5v6.2h-11z" fill="#FFF4C8" stroke="#000" stroke-width="1"/>' +
		'<path d="M1.2 8.2 8 2l6.8 6.2H13L8 3.6 3 8.2z" fill="#D03020" stroke="#000" stroke-width="0.9"/>' +
		'<rect x="6.5" y="9.8" width="3" height="4.4" fill="#3878D0" stroke="#000" stroke-width="0.8"/>'
	),
	quickset: QUICKSET,
	iface: NIC,
	wifi: WIFI,
	fiber: FIBER_ICON,
	mesh: MESH_ICON,
	bridge: BRIDGE,
	ppp: PPP_ICON,
	sw: SWITCH_ICON,
	iptv: IPTV_ICON,
	wg: WG_ICON,
	zerotier: ZT_ICON,
	vpn: VPN_ICON,
	firewall: FIREWALL,
	ip: IP_ICON,
	ipv6: IPV6_ICON,
	ip6: IPV6_ICON,
	routing: ROUTING,
	addr: s(
		'<path d="M8 14.5c3-3 4.6-5.2 4.6-7.5a4.6 4.6 0 1 0-9.2 0c0 2.3 1.6 4.5 4.6 7.5z" fill="#3080E8" stroke="#000" stroke-width="1"/>' +
		'<circle cx="8" cy="6.8" r="1.8" fill="#FFE048" stroke="#000" stroke-width="0.7"/>'
	),
	dhcp: s(
		'<rect x="1.5" y="2" width="9.5" height="11" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M3.5 4.8h5.5M3.5 7.4h4M3.5 10h3.5" fill="none" stroke="#3060B0" stroke-width="1.1"/>' +
		'<circle cx="11" cy="11" r="3.8" fill="#FFE058" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M11 8.8V11l1.6 1" fill="none" stroke="#000" stroke-width="1.1"/>'
	),
	dns: GLOBE('#3898E8', '#98F0B8', ''),
	hosts: px(
		'<path d="M2 2h12v5H2zM2 9h12v5H2z" fill="#000"/>' +
		'<path d="M3 3h10v3H3zM3 10h10v3H3z" fill="#B8C8DC"/>' +
		'<path d="M4 4h2v1H4zM4 11h2v1H4z" fill="#00C030"/>' +
		'<path d="M8 7h1v2H8zM8 4h4v1H8zM8 11h4v1H8z" fill="#305080"/>'
	),
	routes: s(
		'<circle cx="3.2" cy="8" r="1.7" fill="#3080E0" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M5 8h1.5c2.2 0 1.8-4 4.5-4h2.5M11.6 2.2 13.8 4 11.6 5.8" fill="none" stroke="#007828" stroke-width="1.4"/>' +
		'<path d="M6.5 8c2.2 0 1.8 4 4.5 4h2.5M11.6 10.2 13.8 12l-2.2 1.8" fill="none" stroke="#2058C8" stroke-width="1.4"/>'
	),
	neigh: MESH_ICON,
	arp: MESH_ICON,
	queues: s(
		'<circle cx="8" cy="9" r="6" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M3.5 11.5a5 5 0 0 1 9 0" fill="none" stroke="#28A048" stroke-width="1.6"/>' +
		'<path d="M10.8 5.8a5 5 0 0 1 1.7 5.7" fill="none" stroke="#E03020" stroke-width="1.6"/>' +
		'<path d="M8 9.2 11.2 6" fill="none" stroke="#D01818" stroke-width="1.4"/>' +
		'<circle cx="8" cy="9.2" r="1.4" fill="#303030"/>'
	),
	system: GEAR('#A8B8D0', '#4878C8'),
	service: px(
		'<path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2z" fill="#000"/>' +
		'<path d="M3 3h3v3H3z" fill="#3888E0"/>' +
		'<path d="M10 3h3v3h-3z" fill="#F0C030"/>' +
		'<path d="M3 10h3v3H3z" fill="#38B058"/>' +
		'<path d="M11 9h2v5h-2zM9 11h5v2H9z" fill="#0040A0"/>'
	),
	files: FOLDER(),
	log: LOG_ICON,
	graph: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h12v10H2z" fill="#FFF"/>' +
		'<path d="M2 5h12v1H2zM2 8h12v1H2zM2 11h12v1H2z" fill="#E3E3E3"/>' +
		'<path d="M3 11h1v-1h1V8h1V7h1v1h1v1h2V7h1V5h1V4h1v2h-1v2h-1v2H8V9H7V8H6v2H5v2H3z" fill="#008000"/>'
	),
	stats: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h12v10H2z" fill="#FFF"/>' +
		'<path d="M3 8h3v5H3z" fill="#3080E8"/>' +
		'<path d="M7 4h3v9H7z" fill="#38B048"/>' +
		'<path d="M11 6h2v7h-2z" fill="#E87820"/>'
	),
	tools: TOOLS,
	partition: PARTITION,
	supout: SUPOUT,
	store: STORE_ICON,
	terminal: TERMINAL,
	nas: px(
		'<path d="M2 2h12v5H2zM2 9h12v5H2z" fill="#000"/>' +
		'<path d="M3 3h10v3H3zM3 10h10v3H3z" fill="#A8B8C8"/>' +
		'<path d="M4 4h2v1H4zM4 11h2v1H4z" fill="#00C838"/>' +
		'<path d="M8 4h4v1H8zM8 11h4v1H8z" fill="#304868"/>'
	),
	docker: s(
		'<path d="M1.5 8.8h13c0 3.2-2.6 5.2-6.5 5.2s-6.5-2-6.5-5.2z" fill="#2890E8" stroke="#000" stroke-width="1"/>' +
		'<rect x="3.5" y="6" width="2.5" height="2.6" fill="#68C0FF" stroke="#000" stroke-width="0.8"/>' +
		'<rect x="6.5" y="6" width="2.5" height="2.6" fill="#68C0FF" stroke="#000" stroke-width="0.8"/>' +
		'<rect x="6.5" y="3.2" width="2.5" height="2.6" fill="#68C0FF" stroke="#000" stroke-width="0.8"/>' +
		'<rect x="9.5" y="6" width="2.5" height="2.6" fill="#68C0FF" stroke="#000" stroke-width="0.8"/>'
	),
	modem: s(
		'<circle cx="8" cy="6.5" r="1.5" fill="#D03020" stroke="#000" stroke-width="0.8"/>' +
		'<path d="M8 8v6M5.5 14h5" fill="none" stroke="#404040" stroke-width="1.4"/>' +
		'<path d="M5.2 9.2a3.8 3.8 0 0 1 0-5.4M10.8 9.2a3.8 3.8 0 0 0 0-5.4M3 11a6.6 6.6 0 0 1 0-9M13 11a6.6 6.6 0 0 0 0-9" fill="none" stroke="#1880D8" stroke-width="1.2"/>'
	),

	/* pages and tools */
	diag: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h12v10H2z" fill="#182838"/>' +
		'<path d="M2 8h3V6h1V5h1v4h1v2h1V8h5v1h-4v3H8V9H7V6H6v3H2z" fill="#30F060"/>'
	),
	ping: s(
		'<circle cx="8" cy="8" r="1.6" fill="#008020" stroke="#000" stroke-width="0.8"/>' +
		'<path d="M4.6 11.4a4.8 4.8 0 0 1 0-6.8M11.4 4.6a4.8 4.8 0 0 1 0 6.8M2.5 13.5a7.8 7.8 0 0 1 0-11M13.5 2.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="#2070D8" stroke-width="1.3"/>'
	),
	trace: s(
		'<path d="M4 12.5h4.5a2.3 2.3 0 0 0 0-4.5H7.5a2.3 2.3 0 0 1 0-4.5H12" fill="none" stroke="#2068C8" stroke-width="1.5"/>' +
		'<circle cx="3.2" cy="12.5" r="1.8" fill="#30B050" stroke="#000" stroke-width="0.8"/>' +
		'<circle cx="12.8" cy="3.5" r="1.8" fill="#F09820" stroke="#000" stroke-width="0.8"/>'
	),
	lookup: s(
		'<circle cx="7" cy="7" r="4.8" fill="#D8ECFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M10.6 10.6 14.5 14.5" fill="none" stroke="#604020" stroke-width="2" stroke-linecap="round"/>' +
		'<path d="M5.8 5.6a1.3 1.3 0 1 1 1.3 1.8v.6M7 9.6v.2" fill="none" stroke="#0040A0" stroke-width="1.3"/>'
	),
	torch: s(
		'<path d="M5.5 14h5M6.3 11.5h3.4l.7-3.5H5.6z" fill="#B0B8C4" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M8 7.6c-1.8 0-2.8-1.2-2.8-2.6 0-1.4 1.3-2.4 2.8-3.6 1.5 1.2 2.8 2.2 2.8 3.6 0 1.4-1 2.6-2.8 2.6z" fill="#FF9000" stroke="#902000" stroke-width="0.8"/>' +
		'<path d="M8 6.8c-.8 0-1.3-.6-1.3-1.3 0-.7.6-1.2 1.3-1.8.7.6 1.3 1.1 1.3 1.8 0 .7-.5 1.3-1.3 1.3z" fill="#FFFF48"/>'
	),
	sniffer: s(
		'<rect x="1.5" y="4" width="11.5" height="7.5" fill="#FFF4B8" stroke="#000" stroke-width="1"/>' +
		'<path d="M1.5 4.8 7.2 8.5 13 4.8" fill="none" stroke="#605020" stroke-width="1"/>' +
		'<circle cx="11.5" cy="11.2" r="2.6" fill="#C8E8FF" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M13.4 13.1 15 14.8" fill="none" stroke="#000" stroke-width="1.6"/>'
	),
	wol: s(
		'<path d="M4.2 4.8a5.5 5.5 0 1 0 7.6 0" fill="none" stroke="#008828" stroke-width="1.7" stroke-linecap="round"/>' +
		'<path d="M8 2v5.2" fill="none" stroke="#D82820" stroke-width="1.8" stroke-linecap="round"/>'
	),
	ipscan: s(
		'<circle cx="8" cy="8" r="6.2" fill="#E8F8E8" stroke="#005000" stroke-width="1"/>' +
		'<circle cx="8" cy="8" r="3.4" fill="none" stroke="#40A040" stroke-width="0.9"/>' +
		'<path d="M8 8 12.6 3.4" fill="none" stroke="#008000" stroke-width="1.5"/>' +
		'<circle cx="8" cy="8" r="1.2" fill="#006000"/>'
	),
	backup: s(
		'<path d="M2 4.8h12v9.2H2z" fill="#D8A860" stroke="#000" stroke-width="1"/>' +
		'<path d="M2 4.8 3.8 2h8.4L14 4.8z" fill="#F0C880" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M8 7v4.5M5.8 9.6 8 11.8l2.2-2.2" fill="none" stroke="#0040A0" stroke-width="1.5"/>'
	),
	health: s(
		'<path d="M6.5 2.5a1.5 1.5 0 0 1 3 0v6.3a2.6 2.6 0 1 1-3 0z" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 7.5v3.5" fill="none" stroke="#E02020" stroke-width="1.8"/>' +
		'<circle cx="8" cy="11.4" r="1.5" fill="#E02020"/>' +
		'<path d="M11 4.5h2.5M11 7h2" fill="none" stroke="#404040" stroke-width="1"/>'
	),
	hdd: s(
		'<path d="M2 8.5h12v5H2z" fill="#A0B0C0" stroke="#000" stroke-width="1"/>' +
		'<path d="M2 8.5 4.2 3h7.6L14 8.5z" fill="#D8E0E8" stroke="#000" stroke-width="1"/>' +
		'<rect x="4" y="10.3" width="4" height="1.4" fill="#405060"/>' +
		'<circle cx="11.6" cy="11" r="1" fill="#00C838"/>'
	),
	temp: s(
		'<path d="M6.5 2.5a1.5 1.5 0 0 1 3 0v6.3a2.6 2.6 0 1 1-3 0z" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 6.5v4.5" fill="none" stroke="#E02020" stroke-width="1.8"/>' +
		'<circle cx="8" cy="11.4" r="1.5" fill="#E02020"/>'
	),
	sidebar: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h4v10H2z" fill="#4D50CC"/>' +
		'<path d="M6 3h8v10H6z" fill="#FFF"/>'
	),
	resources: MON('#E8F8FF',
		'<path d="M3 8h2V6h1V5h1v3h1V7h1V6h4v1h-3v1H9v1H7V6H6v3H3z" fill="#008000"/>'
	),
	admin: px(
		'<path d="M5 4h1V3h4v1h1v3h2v8H3V7h2z" fill="#000"/>' +
		'<path d="M6 4h4v3H6z" fill="#F0F0F0"/>' +
		'<path d="M4 8h8v6H4z" fill="#F0C830"/>' +
		'<path d="M7 10h2v2H7z" fill="#000"/>'
	),
	ssh: s(
		'<circle cx="5.2" cy="10.8" r="3.2" fill="#F0C830" stroke="#000" stroke-width="1"/>' +
		'<circle cx="4.8" cy="11.2" r="1" fill="#FFF"/>' +
		'<path d="M7.6 8.4 13.8 2.2M10.8 5.2l2.2 2.2M12.4 3.6l1.8 1.8" fill="none" stroke="#906800" stroke-width="1.6"/>'
	),
	user: s(
		'<circle cx="8" cy="5" r="2.8" fill="#FFD0A0" stroke="#000" stroke-width="1"/>' +
		'<path d="M2.5 14.2a5.5 4.2 0 0 1 11 0z" fill="#3878D0" stroke="#000" stroke-width="1"/>'
	),
	software: s(
		'<path d="M8 1.8 13.8 5v6L8 14.2 2.2 11V5z" fill="#D8A050" stroke="#000" stroke-width="1"/>' +
		'<path d="M2.2 5 8 8.2 13.8 5" fill="#F0C878" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M8 8.2v6" fill="none" stroke="#000" stroke-width="0.9"/>'
	),
	startup: s(
		'<path d="M2 3.5h11M2 8h5M2 12.5h5" fill="none" stroke="#404040" stroke-width="1.4"/>' +
		'<path d="M9.5 6.8v7l5-3.5z" fill="#20A038" stroke="#000" stroke-width="0.9"/>'
	),
	history: s(
		'<circle cx="8.5" cy="8.5" r="5.6" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M2 2.5v3.5h3.5" fill="none" stroke="#0040B0" stroke-width="1.5"/>' +
		'<path d="M8.5 5.2v3.3l2.4 1.4" fill="none" stroke="#0040B0" stroke-width="1.3"/>'
	),
	cron: px(
		'<path d="M2 3h12v11H2z" fill="#000"/>' +
		'<path d="M3 4h10v2H3z" fill="#D03020"/>' +
		'<path d="M3 6h10v7H3z" fill="#FFF"/>' +
		'<path d="M5 1h1v3H5zM10 1h1v3h-1z" fill="#303030"/>' +
		'<path d="M5 9h1v1h1v1h1v-1h1V9h1V8h1v1h-1v1H9v1H8v1H7v-1H6v-1H5z" fill="#008028"/>'
	),
	mounts: s(
		'<path d="M2 8.5h12v5H2z" fill="#A0B0C0" stroke="#000" stroke-width="1"/>' +
		'<path d="M2 8.5 4.2 3h7.6L14 8.5z" fill="#D8E0E8" stroke="#000" stroke-width="1"/>' +
		'<circle cx="11.6" cy="11" r="1" fill="#00C838"/>'
	),
	leds: s(
		'<path d="M5.6 11.2c0-1.6-2.2-2.2-2.2-5a4.6 4.6 0 0 1 9.2 0c0 2.8-2.2 3.4-2.2 5z" fill="#FFE848" stroke="#000" stroke-width="1"/>' +
		'<rect x="6" y="11.4" width="4" height="2.6" fill="#A0A8B0" stroke="#000" stroke-width="0.9"/>'
	),
	flash: s(
		'<path d="M2 10v4h12v-4" fill="#D0D8E0" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 10.5V2.5M4.8 5.8 8 2.5l3.2 3.3" fill="none" stroke="#0060D0" stroke-width="1.8"/>'
	),
	upgrade: s(
		'<circle cx="8" cy="8" r="6.2" fill="#30A848" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 11.5V4.5M5 7.5 8 4.5l3 3" fill="none" stroke="#FFF" stroke-width="1.8"/>'
	),
	reboot: s(
		'<path d="M13 8.8a5.2 5.2 0 1 1-1.5-4.3L13.5 6" fill="none" stroke="#2068D0" stroke-width="1.8"/>' +
		'<path d="M13.5 2.5V6.5H9.5z" fill="#2068D0" stroke="#000" stroke-width="0.7"/>'
	),
	power: s(
		'<path d="M4.6 3.8a5.8 5.8 0 1 0 6.8 0" fill="none" stroke="#D82020" stroke-width="1.8" stroke-linecap="round"/>' +
		'<path d="M8 1.8v6" fill="none" stroke="#D82020" stroke-width="1.8" stroke-linecap="round"/>'
	),
	cpu: px(
		'<path d="M5 1h1v2H5zM10 1h1v2h-1zM5 13h1v2H5zM10 13h1v2h-1zM1 5h2v1H1zM1 10h2v1H1zM13 5h2v1h-2zM13 10h2v1h-2z" fill="#B89020"/>' +
		'<path d="M3 3h10v10H3z" fill="#000"/>' +
		'<path d="M4 4h8v8H4z" fill="#308848"/>' +
		'<path d="M6 6h4v4H6z" fill="#303840"/>'
	),
	conns: s(
		'<path d="M2 5.5h10.5M10 3l2.8 2.5L10 8" fill="none" stroke="#008020" stroke-width="1.6"/>' +
		'<path d="M14 10.5H3.5M6 8l-2.8 2.5L6 13" fill="none" stroke="#2060D0" stroke-width="1.6"/>'
	),
	usb: s(
		'<path d="M8 14V3M6 4.8 8 2.2l2 2.6" fill="none" stroke="#0040A0" stroke-width="1.5"/>' +
		'<path d="M8 11.2 4.5 9.2V7M8 9.2 11.5 7.2V5.5" fill="none" stroke="#0040A0" stroke-width="1.2"/>' +
		'<circle cx="4.5" cy="6.8" r="1.2" fill="#E04020"/>' +
		'<rect x="10.4" y="4.5" width="2.2" height="2.2" fill="#20A040"/>'
	),
	ddns: s(
		'<path d="M4.5 12.2a3.2 3.2 0 0 1-.4-6.4 4.2 4.2 0 0 1 8 .8 2.9 2.9 0 0 1-.5 5.6z" fill="#88C8FF" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 14V8.5M6 10.4 8 8.4l2 2" fill="none" stroke="#0040A0" stroke-width="1.5"/>'
	),
	upnp: s(
		'<path d="M5.5 2v3.2M10.5 2v3.2" fill="none" stroke="#606060" stroke-width="1.6"/>' +
		'<path d="M4 5.2h8v3a4 4 0 0 1-8 0z" fill="#3888E0" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 12.2V14.5" fill="none" stroke="#000" stroke-width="1.6"/>'
	),
	block: s(
		'<circle cx="8" cy="8" r="6" fill="#FFE8E8" stroke="#D81818" stroke-width="1.8"/>' +
		'<path d="M3.8 3.8l8.4 8.4" fill="none" stroke="#D81818" stroke-width="1.8"/>'
	),
	printer: px(
		'<path d="M4 2h8v4h2v5h-2v3H4v-3H2V6h2z" fill="#000"/>' +
		'<path d="M5 3h6v3H5zM5 10h6v3H5z" fill="#FFF"/>' +
		'<path d="M3 7h10v3H3z" fill="#B0B8C4"/>'
	),
	share: s(
		'<path d="M5 8l6-3.5M5 8l6 3.5" fill="none" stroke="#404040" stroke-width="1.3"/>' +
		'<circle cx="11.5" cy="4.2" r="2" fill="#3088E8" stroke="#000" stroke-width="0.8"/>' +
		'<circle cx="4.5" cy="8" r="2" fill="#38B058" stroke="#000" stroke-width="0.8"/>' +
		'<circle cx="11.5" cy="11.8" r="2" fill="#F0B828" stroke="#000" stroke-width="0.8"/>'
	),
	lb: s(
		'<path d="M2 8h3l3-4.2h5.5M11.6 2 13.8 3.8 11.6 5.6" fill="none" stroke="#008028" stroke-width="1.5"/>' +
		'<path d="M5 8l3 4.2h5.5M11.6 10.4 13.8 12.2 11.6 14" fill="none" stroke="#2060D0" stroke-width="1.5"/>'
	),
	cert: s(
		'<rect x="2" y="2.5" width="11.5" height="9" fill="#FFFBE0" stroke="#000" stroke-width="1"/>' +
		'<path d="M4.2 5.5h7M4.2 8h4" fill="none" stroke="#606060" stroke-width="1"/>' +
		'<circle cx="11.5" cy="10.2" r="2.2" fill="#D82820" stroke="#000" stroke-width="0.8"/>' +
		'<path d="M10.4 12.2v2.8l1.1-.8 1.1.8v-2.8" fill="#D82820"/>'
	),
	cmd: TERMINAL,
	page: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h12v2H2z" fill="#4D50CC"/>' +
		'<path d="M2 5h12v8H2z" fill="#FFF"/>' +
		'<path d="M4 7h8v1H4zM4 10h5v1H4z" fill="#506080"/>'
	),
	lock: px(
		'<path d="M5 4h1V3h4v1h1v3h2v8H3V7h2z" fill="#000"/>' +
		'<path d="M6 4h4v3H6z" fill="#F0F0F0"/>' +
		'<path d="M4 8h8v6H4z" fill="#F0C830"/>'
	),

	/* header & resource panel — exact WinBox 3.43 bitmaps for Undo/Redo */
	logout: px(
		'<path d="M8 2h6v12H8v-1h5V3H8z" fill="#000"/>' +
		'<path d="M9 3h4v10H9z" fill="#F0D898"/>' +
		'<path d="M2 7h6V5h1v1h1v1h1v2h-1v1H9v1H8V9H2z" fill="#D02020"/>'
	),
	undo: BMP_0416,
	redo: BMP_0417,
	find: s(
		'<circle cx="6.8" cy="6.8" r="4.6" fill="#D8ECFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M10.4 10.4 14.5 14.5" fill="none" stroke="#604020" stroke-width="2" stroke-linecap="round"/>'
	),
	windows: px(
		'<path d="M5 2h10v9H5z" fill="#000"/>' +
		'<path d="M6 3h8v2H6z" fill="#A0A0A0"/>' +
		'<path d="M6 5h8v5H6z" fill="#FFF"/>' +
		'<path d="M1 5h10v9H1z" fill="#000"/>' +
		'<path d="M2 6h8v2H2z" fill="#4D50CC"/>' +
		'<path d="M2 8h8v5H2z" fill="#FFF"/>'
	),
	newapp: px(
		'<path d="M2 4h10v10H2z" fill="#000"/>' +
		'<path d="M3 5h8v2H3z" fill="#4D50CC"/>' +
		'<path d="M3 7h8v6H3z" fill="#FFF"/>' +
		'<path d="M10 2h5v5h-1V4h-1v1h-1v1h-1v1H9V6h1V5h1V4h1V3h-2z" fill="#0060D0"/>'
	),
	memory: px(
		'<path d="M1 4h14v7H1z" fill="#000"/>' +
		'<path d="M2 5h12v5H2z" fill="#289048"/>' +
		'<path d="M3 6h2v3H3zM7 6h2v3H7zM11 6h2v3h-2z" fill="#283038"/>' +
		'<path d="M3 11h1v3H3zM6 11h1v3H6zM9 11h1v3H9zM12 11h1v3h-1z" fill="#D8A820"/>'
	),
	uptime: s(
		'<circle cx="8" cy="9" r="5.5" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M6.2 2h3.6M8 2v1.6" fill="none" stroke="#404040" stroke-width="1.4"/>' +
		'<path d="M8 5.8V9l2.4 1.4" fill="none" stroke="#0060C0" stroke-width="1.4"/>'
	),
	time: s(
		'<circle cx="8" cy="8" r="6.2" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 4v4l2.8 1.8" fill="none" stroke="#000080" stroke-width="1.4"/>'
	),
	router: px(
		'<path d="M11 2h2v7h-2z" fill="#303030"/>' +
		'<path d="M1 8h14v6H1z" fill="#000"/>' +
		'<path d="M2 9h12v4H2z" fill="#5888C8"/>' +
		'<path d="M3 10h2v2H3z" fill="#42DF42"/>' +
		'<path d="M6 10h2v2H6z" fill="#FFE040"/>'
	),
	about: s(
		'<circle cx="8" cy="8" r="6.2" fill="#3078E0" stroke="#000" stroke-width="1"/>' +
		'<path d="M8 7v4.5M8 4.2v.6" fill="none" stroke="#FFF" stroke-width="2" stroke-linecap="square"/>'
	)
};

/* Exact extracted WinBox 3.43 toolbar, control, arrow & row icons */
const SMALL = {
	/* 1:1 WinBox 3.43 Toolbar & Action Bitmaps (with exact hollow 3D embossed disabled states!) */
	plus: BMP_0410,
	add: BMP_0410,
	minus: BMP_0411,
	trash: BMP_0411,
	check: BMP_0412,
	play: BMP_0412,
	close: BMP_0413,
	pause: BMP_0413,
	stop: BMP_0413,
	stopf: BMP_0413,
	comment: BMP_0414,
	comments: BMP_0414,
	filter: BMP_0415,
	flist: BMP_0415,
	undo: BMP_0416,
	reset: BMP_0416,
	redo: BMP_0417,
	copy: BMP_0418,
	paste: BMP_0419,
	back: BMP_0420,
	fwd: BMP_0421,
	excl: BMP_0440,
	not: BMP_0440,

	/* 1:1 WinBox 3.43 Control, Caption, Submenu, Sort & Arrow Bitmaps */
	max: BMP_0338,
	restore: BMP_0341,
	capclose: BMP_0331,
	chevs: BMP_0325,
	chev: BMP_0325,
	colmenu: BMP_0325,
	combodrop: BMP_0323,
	subarrow: BMP_0400,
	sortdn: BMP_0300,
	sortup: BMP_0301,
	sortdn2: BMP_0302,
	sortup2: BMP_0303,
	fltplus: BMP_0329,
	fltminus: BMP_0330,
	coldn: BMP_0447,
	colup: BMP_0448,
	dblboth: BMP_0444,
	dbldn: BMP_0445,
	dblup: BMP_0446,
	dbldis: BMP_0449,
	scrup: BMP_0334,
	scrdn: BMP_0335,
	scrl: BMP_0336,
	scrr: BMP_0337,
	checker: BMP_0305,
	playf: px('<path d="M4 2h1v1h2v1h2v1h2v1h1v1h1v2h-1v1h-1v1H9v1H7v1H5v1H4z" fill="#000"/><path d="M5 4h1v1h2v1h2v1h2v2h-2v1H8v1H6v1H5z" fill="#008000"/>'),

	/* Remaining SMALL controls (complete 97-key parity with winbox.icons) */
	newobj: px(
		'<path d="M2 4h10v10H2z" fill="#000"/>' +
		'<path d="M3 5h8v8H3z" fill="#FFF"/>' +
		'<path d="M9 2h5v5h-1V4h-1v1h-1v1h-1v1H9v1H8V7h1V6h1V5h1V4h1V3H9z" fill="#0000FF"/>'
	),
	newwin: BIG.windows,
	menu: px('<path d="M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z" fill="#000"/>'),
	dots: px('<path d="M3 7h2v2H3zM7 7h2v2H7zM11 7h2v2h-2z" fill="#000"/>'),
	drag: px('<path d="M5 3h2v2H5zM9 3h2v2H9zM5 7h2v2H5zM9 7h2v2H9zM5 11h2v2H5zM9 11h2v2H9z" fill="#696969"/>'),
	find: BIG.find,
	cols: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h12v3H2z" fill="#D8D8D8"/>' +
		'<path d="M2 6h12v7H2z" fill="#FFF"/>' +
		'<path d="M6 3h1v10H6zM10 3h1v10h-1z" fill="#696969"/>'
	),
	panel: px(
		'<path d="M1 2h14v12H1z" fill="#000"/>' +
		'<path d="M2 3h8v10H2z" fill="#FFF"/>' +
		'<path d="M10 3h4v10h-4z" fill="#D0D8E8"/>' +
		'<path d="M10 3h1v10h-1z" fill="#696969"/>'
	),
	sidebar: BIG.sidebar,
	reload: BIG.reboot,
	edit: s(
		'<path d="M2 14l.8-3.4L10.6 2.8 13.2 5.4 5.4 13.2z" fill="#FFE048" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M10.6 2.8 12 1.4 14.6 4 13.2 5.4z" fill="#F08080" stroke="#000" stroke-width="0.8"/>'
	),
	acts: s(
		'<path d="M9 1.5 3.2 8.8H7.5L6.5 14.5l6.3-7.5H8.5z" fill="#FFE030" stroke="#000" stroke-width="0.9"/>'
	),
	wrench: TOOLS,
	flag: s(
		'<path d="M3.5 14.5V2" fill="none" stroke="#303030" stroke-width="1.4"/>' +
		'<path d="M4 2.5h9.2L10.8 5.8 13.2 9H4z" fill="#E02820" stroke="#000" stroke-width="0.9"/>'
	),
	info: BIG.about,
	ext: s(
		'<path d="M6 2.5h7.5V10M13.5 2.5 3.5 12.5" fill="none" stroke="#0050C0" stroke-width="1.8"/>'
	),
	down: s(
		'<path d="M8 2v8M4.5 7 8 10.6 11.5 7M2.5 13.5h11" fill="none" stroke="#0060C0" stroke-width="1.8"/>'
	),
	up: s(
		'<path d="M8 10.8V2.5M4.5 6 8 2.5 11.5 6M2.5 13.5h11" fill="none" stroke="#008028" stroke-width="1.8"/>'
	),
	folder: FOLDER(),
	folderadd: FOLDER('<path d="M10 7h2v5h-2zM8 9h6v1H8z" fill="#0000FF"/>'),
	file: DOC(),
	fileadd: DOC('<path d="M7 7h2v5H7zM5 9h6v1H5z" fill="#0000FF"/>'),
	rename: px(
		'<path d="M1 4h14v8H1z" fill="#000"/>' +
		'<path d="M2 5h12v6H2z" fill="#FFF"/>' +
		'<path d="M7 2h4v1H9v10h2v1H7v-1h2V3H7z" fill="#000080"/>'
	),
	archive: BIG.backup,
	qr: px(
		'<path d="M1 1h14v14H1z" fill="#000"/>' +
		'<path d="M2 2h12v12H2z" fill="#FFF"/>' +
		'<path d="M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h2v2H9zM11 11h2v2h-2z" fill="#000"/>'
	),
	export: s(
		'<path d="M2.5 9.5v4h11v-4" fill="none" stroke="#404040" stroke-width="1.4"/>' +
		'<path d="M8 10V2.5M5 5.5 8 2.5l3 3" fill="none" stroke="#007828" stroke-width="1.8"/>'
	),
	import: s(
		'<path d="M2.5 9.5v4h11v-4" fill="none" stroke="#404040" stroke-width="1.4"/>' +
		'<path d="M8 2.5V10M5 7 8 10l3-3" fill="none" stroke="#0058C8" stroke-width="1.8"/>'
	),
	full: px(
		'<path d="M2 2h4v1H3v3H2zM10 2h4v4h-1V3h-3zM13 10h1v4h-4v-1h3zM2 10h1v3h3v1H2z" fill="#000"/>'
	),
	tx: BMP_0326,
	rx: BMP_0325,
	eye: s(
		'<path d="M1.5 8c3-4.5 10-4.5 13 0-3 4.5-10 4.5-13 0z" fill="#FFF" stroke="#000" stroke-width="1"/>' +
		'<circle cx="8" cy="8" r="2.2" fill="#2060C0" stroke="#000" stroke-width="0.7"/>'
	),
	eyeoff: s(
		'<path d="M1.5 8c3-4.5 10-4.5 13 0-3 4.5-10 4.5-13 0z" fill="#E4E4E4" stroke="#606060" stroke-width="1"/>' +
		'<path d="M2.5 13.5 13.5 2.5" fill="none" stroke="#C02020" stroke-width="1.6"/>'
	),
	clear: BMP_0413,

	/* interface types & row icons */
	link: s(
		'<path d="M1.5 8h4M10.5 8h4" fill="none" stroke="#3060B0" stroke-width="1.8"/>' +
		'<circle cx="8" cy="8" r="2.6" fill="#40C058" stroke="#000" stroke-width="0.9"/>'
	),
	eth: NIC,
	wifi: WIFI,
	brdg: BRIDGE,
	vlan: s(
		'<path d="M8 2 14.5 5.8 8 9.6 1.5 5.8z" fill="#4898E8" stroke="#000" stroke-width="0.9"/>' +
		'<path d="M1.5 9.8 8 13.6 14.5 9.8" fill="none" stroke="#006828" stroke-width="1.6"/>'
	),
	tun: s(
		'<rect x="1.5" y="4" width="13" height="8" fill="#D0E0F8" stroke="#000" stroke-width="1"/>' +
		'<path d="M3.5 8h7.5M8.8 5.8 11.5 8 8.8 10.2" fill="none" stroke="#0050C0" stroke-width="1.6"/>'
	),
	wg: WG_ICON,
	loop: s(
		'<path d="M4.5 5.5h6.5a2.8 2.8 0 0 1 0 5.6H3M5.5 8.5 2.5 11.1 5.5 13.6" fill="none" stroke="#2070C8" stroke-width="1.6"/>'
	),
	ppp: PPP_ICON,
	user: BIG.user,
	host: MON('#68B0F8'),
	clock: BIG.time,
	key: BIG.ssh,
	globe: BIG.dns,
	route: BIG.routes,
	pin: BIG.addr,
	ban: BIG.block,
	zone: s(
		'<rect x="2" y="2" width="12" height="12" fill="#D8F0D8" stroke="#007828" stroke-width="1.5" stroke-dasharray="3 1.5"/>'
	),
	natin: s(
		'<path d="M13 2v12" fill="none" stroke="#404040" stroke-width="1.8"/>' +
		'<path d="M2 8h7.5M7 5.2 10 8l-3 2.8" fill="none" stroke="#008028" stroke-width="1.8"/>'
	),
	natout: s(
		'<path d="M3 2v12" fill="none" stroke="#404040" stroke-width="1.8"/>' +
		'<path d="M6 8h7.5M11 5.2 14 8l-3 2.8" fill="none" stroke="#D06000" stroke-width="1.8"/>'
	),
	mark: s(
		'<path d="M2 2h6l6 6-6 6-6-6z" fill="#FFE048" stroke="#000" stroke-width="1"/>' +
		'<circle cx="5.2" cy="5.2" r="1.2" fill="#000"/>'
	),
	disk: BIG.hdd,
	led: BIG.leds,
	cpu: BIG.cpu,
	list: px(
		'<path d="M5 3h9v2H5zM5 7h9v2H5zM5 11h9v2H5z" fill="#303030"/>' +
		'<path d="M2 3h2v2H2zM2 7h2v2H2zM2 11h2v2H2z" fill="#2068D8"/>'
	),
	power: BIG.power,
	svc: BIG.service,
	radio: BIG.modem,
	sched: BIG.cron,
	temp: BIG.temp,
	ip: IP_ICON,
	ipv6: IPV6_ICON,
	routing: ROUTING,
	partition: PARTITION,
	zerotier: ZT_ICON,
	mesh: MESH_ICON,
	fiber: FIBER_ICON,
	iptv: IPTV_ICON,
	store: STORE_ICON,
	quickset: QUICKSET,
	supout: SUPOUT
};

return baseclass.extend({
	__init__() {
		const setPack = (icm.api && icm.api.setPack) || icm.setPack;

		if (typeof(setPack) == 'function')
			setPack.call(icm.api || icm, { big: BIG, small: SMALL });
	}
});
