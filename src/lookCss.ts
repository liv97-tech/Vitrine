/*
 * The look of the former theme "Scarlett Look" (1.8): Steam's own pages and menus in Scarlett's colours and shapes (after Scarlett, MIT,
 * (c) 2026 Hussein Eltarras). The class names are those of older Steam versions; look.ts turns them into the current ones.
 */
export const LOOK = `
/* Values from Scarlett's own default theme (Scarlett/Themes/scarlett.default/theme.json, MIT). */
:root {
    --scl-bg: #0A0A0A;
    --scl-page: #1C1C1C;
    --scl-sunken: #131313;
    --scl-raised: #282828;
    --scl-focused: #3A3A3A;
    --scl-divider: #2E2E2E;
    --scl-border: #4A4A4A;
    --scl-bg-rgb: 10 10 10;
    --scl-highlight: #FFFFFF; /* the focus ring; the Scarlett Shell plugin can change it, and the surfaces above */
    --scl-text: #FFFFFF;
    --scl-text-2: #C5C5C5;
    --scl-text-3: #A9A9A9;
    --scl-on-light: #111111;
    --scl-button: #F2F2F2;
    --scl-select: var(--scl-accent, #4CC2FF); /* what is selected, in every menu */
    --scl-on-accent: #111111;
    --scl-r-s: calc(6px * var(--scs-k, 1));
    --scl-r-m: calc(8px * var(--scs-k, 1));
    --scl-r-l: calc(10px * var(--scs-k, 1));
    --scl-r-xl: calc(16px * var(--scs-k, 1));
    --scl-ring: 3px;
    --scl-ring-gap: 3px;
    --scl-fast: 150ms;
}

/* Focus ring: solid white, rounded, no blinking */
.focusring_FocusRing_1IZrQ {
    outline: var(--scl-ring) solid var(--scl-highlight) !important;
    outline-offset: 0;
    border-radius: var(--scl-r-l);
    animation: none !important;
}

/* Buttons */
button.gamepaddialog_Button_1kn70.DialogButton {
    background: rgba(255, 255, 255, .1);
    color: var(--scl-text);
    border-radius: var(--scl-r-m);
    transition: background-color var(--scl-fast), color var(--scl-fast);
}
button.gamepaddialog_Button_1kn70.DialogButton.gpfocus {
    background: var(--scl-select);
    color: var(--scl-on-accent);
}

/* Toggles and sliders in the accent colour */
.gamepaddialog_ToggleRail_2JtC3::before {
    background: var(--scl-accent, #4CC2FF);
}
.gamepadslider_SliderTrack_Mq25N::before {
    background: var(--scl-accent, #4CC2FF);
}

/* Pop-up menus */
.gamepadcontextmenu_BasicContextMenuContainer_2ZDB6 .gamepadcontextmenu_contextMenuContents_sIgB- {
    background: var(--scl-page);
    border: 1px solid var(--scl-divider);
    border-radius: var(--scl-r-xl);
}
.gamepadcontextmenu_BasicContextMenuContainer_2ZDB6 .gamepadcontextmenu_contextMenuItem_1sdvo {
    background: transparent;
    color: var(--scl-text);
    border-radius: var(--scl-r-m);
    animation: none;
}
.gamepadcontextmenu_BasicContextMenuContainer_2ZDB6 .gamepadcontextmenu_contextMenuItem_1sdvo.gpfocus {
    background: var(--scl-select);
    color: var(--scl-on-accent);
}
.gamepadcontextmenu_BasicContextMenuContainer_2ZDB6 .gamepadcontextmenu_contextMenuItem_1sdvo * {
    color: inherit;
}
.gamepaddialog_GamepadDialogContent_3joNk {
    background: var(--scl-page);
    border-radius: var(--scl-r-xl);
}

/* Top bar and button hints blend into the page */
#header,
#header::before,
#header.header_Header_1E_SL,
#header.header_Header_1E_SL::before {
    background: var(--scl-page) !important;
    box-shadow: none;
}
#Footer,
.footer_BasicFooter_3T1iF {
    background: var(--scl-page) !important;
    border: 0;
    box-shadow: none;
}
.actionbuttonlegenditem_ActionButtonLabel_31Jnn {
    color: var(--scl-text-2);
    text-transform: none;
    font-weight: 500;
}

/* On Home both sit directly on the artwork */
body:has(.RecentGamesContainer) #header.header_Header_1E_SL,
body:has(.RecentGamesContainer) #header.header_Header_1E_SL::before,
body:has(.RecentGamesContainer) #Footer,
body:has(.RecentGamesContainer) .footer_BasicFooter_3T1iF {
    background: transparent !important;
}

/* Focused top bar item: light pill */
#header .header_HeaderItem_2HnVd {
    border-radius: calc(999px * var(--scs-k, 1));
}
#header .header_HeaderItem_2HnVd.gpfocus,
#header .header_HeaderItem_2HnVd.gpfocuswithin {
    background: var(--scl-select);
    color: var(--scl-on-accent);
}

/* Your profile picture: Steam leaves more room on one side of it, so a pill would sit off centre.
   An outline that follows the picture itself is always even. */
#header .header_HeaderItem_2HnVd:has(img).gpfocus,
#header .header_HeaderItem_2HnVd:has(img).gpfocuswithin {
    background: transparent !important;
    box-shadow: none !important;
    filter: drop-shadow(2px 0 0 var(--scl-select)) drop-shadow(-2px 0 0 var(--scl-select))
            drop-shadow(0 2px 0 var(--scl-select)) drop-shadow(0 -2px 0 var(--scl-select));
}

/* No faint edge under the bar where it is see-through */
body:has(.RecentGamesContainer) #header,
body:has(.RecentGamesContainer) #header::before {
    backdrop-filter: none !important;
    box-shadow: none !important;
}

/* Page */
.gamepadhome_ScrollArea_3PhGY,
.gamepadhome_TabbedContent_cE1Sa,
.gamepadui_BasicHome_3LYP1.gamepadui_OpaqueBackground_b084m {
    background: var(--scl-bg) !important;
}
.gamepadhome_TabbedContent_cE1Sa {
    margin-top: 0;
}

/* Artwork: true colours, fading to black under the tiles */
.gamepadhomerecentgames_RecentGamesBackground_1SRox {
    filter: none !important;
    opacity: 1 !important;
}
.RecentGamesBackgroundContainer,
.RecentGamesBackgroundImages,
.gamepadhomerecentgames_RecentGamesBackgroundImage_3Mp8R {
    -webkit-mask-image: none;
    mask-image: none;
}
.gamepadhomerecentgames_RecentGamesBackgroundFadeGradient_1ksIq {
    display: none;
}
.gamepadhomerecentgames_RecentGamesBackgroundContainer_QNkOt::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
        linear-gradient(to bottom, rgb(var(--scl-bg-rgb) / .55) 0, rgb(var(--scl-bg-rgb) / 0) 18%),
        linear-gradient(to top, var(--scl-bg) 4%, rgb(var(--scl-bg-rgb) / .8) 26%, rgb(var(--scl-bg-rgb) / 0) 62%),
        linear-gradient(to right, rgb(var(--scl-bg-rgb) / .5) 0, rgb(var(--scl-bg-rgb) / 0) 45%);
}

/* Tile row along the bottom, game name above the selected tile */
.gamepadhomerecentgames_RecentGamesHeader_35iRe {
    display: none;
}
.gamepadhomerecentgames_RecentGamesInnerContainer_282X0 {
    /* screen, less top bar, button hints and its padding */
    height: calc(100vh - 80px - 14px - 58px);
}
.gamepadhomerecentgames_RecentGamesInnerContainer_282X0 .basicgamecarousel_BasicGameCarousel_3MdH5 {
    position: absolute !important;
    bottom: 0;
    padding-top: 96px;
}
.basicgamecarousel_BasicGameCarousel_3MdH5 > .ReactVirtualized__Grid__innerScrollContainer {
    height: 221px !important;
}
.basicgamecarousel_CarouselGameLabelWrapper_ZkD6W {
    position: absolute;
    top: -68px;
    padding-top: 0;
}
.basicgamecarousel_CarouselGameLabel_3CKji .appportrait_Message_3CRLA {
    color: var(--scl-text) !important;
    font-size: 24px;
    line-height: 30px;
    font-weight: 700;
    text-transform: none;
    text-shadow: 0 1px 8px rgba(0, 0, 0, .6);
}
.basicgamecarousel_SubMessage_1BtXg {
    color: var(--scl-text-2) !important;
    font-size: 14px;
    text-transform: none;
}

/* "View more" tile */
.basicgamecarousel_BasicGameCarouselItem_3YYQ9 .basicgamecarousel_TextBoxCarouselContents_3bvCH {
    background: var(--scl-raised);
    color: var(--scl-text);
    border-radius: var(--scl-r-l);
}

/* Covers, on Home and in the library */
.appportrait_LibraryItemBox_WYgDg,
.appportrait_LibraryItemBox_WYgDg .libraryassetimage_Container_1R9r2,
.appportrait_LibraryItemBox_WYgDg .libraryassetimage_Image_24_Au,
.BasicUI .appportrait_LibraryItemBox_WYgDg::after,
.BasicUI .appportrait_LibraryItemBox_WYgDg .libraryassetimage_GreyBackground_2E7G8 {
    border-radius: var(--scl-r-l);
}
.BasicUI .appportrait_LibraryItemBox_WYgDg::after {
    background: none;
    animation: none !important;
}
.BasicUI .appportrait_LibraryItemBox_WYgDg.Focusable:focus,
.BasicUI .appportrait_LibraryItemBox_WYgDg.gpfocus {
    outline: var(--scl-ring) solid var(--scl-highlight) !important;
    outline-offset: var(--scl-ring-gap);
    animation: none;
}

/* Charcoal page */
.gamepadlibrary_GamepadLibrary_ZBBhe,
.gamepadlibrary_GamepadLibrary_ZBBhe .scrollpanel_ScrollPanel_1CXdi,
.gamepadlibrary_GamepadLibrary_ZBBhe .gamepadtabbedpage_GamepadTabbedPage_3IBLc,
.gamepadlibrary_GamepadLibrary_ZBBhe .gamepadtabbedpage_TabHeaderRowWrapper_2Jobs,
.gamepadlibrary_GamepadLibrary_ZBBhe .gamepadtabbedpage_TabHeaderRowWrapper_2Jobs::before {
    background: var(--scl-page) !important;
}

/* Tabs: plain text, white dot under the current one */
.gamepadtabbedpage_Tab_3eEbS {
    position: relative;
    color: var(--scl-text-3);
    text-transform: none;
    letter-spacing: 0;
    border-radius: var(--scl-r-m);
}
.gamepadtabbedpage_Tab_3eEbS.gamepadtabbedpage_Selected_3Gp1b {
    background: transparent;
    color: var(--scl-text);
}
.gamepadtabbedpage_Tab_3eEbS.gamepadtabbedpage_Selected_3Gp1b::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 1px;
    width: 5px;
    height: 5px;
    margin-left: -2.5px;
    border-radius: 50%;
    background: currentColor;
}
.gamepadtabbedpage_Tab_3eEbS.gpfocus,
.gamepadtabbedpage_Tab_3eEbS.gamepadtabbedpage_Selected_3Gp1b.gpfocus {
    background: var(--scl-select);
    color: var(--scl-on-accent);
    box-shadow: none;
}
.gamepadtabbedpage_Tab_3eEbS .gamepadtabbedpage_TabCount_1ui4I {
    color: inherit;
    opacity: .7;
}

/* Game page: white Play button, charcoal below the artwork */
.appdetails_ScrollContainer_2l416,
.appdetailsoverview_Container_27RcN {
    background: var(--scl-page);
}
.basicappdetailssectionstyler_PlaySection_3scbH {
    background: var(--scl-page);
}
.basicappdetailssectionstyler_AppActionButton_QsZdW.appactionbutton_PlayButtonContainer_1FnJ6 {
    border-radius: var(--scl-r-m);
    overflow: hidden;
}
.appactionbutton_PlayButtonContainer_1FnJ6.appactionbutton_Green_3cI5T .appactionbutton_PlayButton_3ydig {
    background: var(--scl-play, var(--scl-button)) !important;
    color: var(--scl-on-light) !important;
}
.appactionbutton_PlayButtonContainer_1FnJ6.appactionbutton_Green_3cI5T .appactionbutton_ButtonText_33cnX,
.appactionbutton_PlayButtonContainer_1FnJ6.appactionbutton_Green_3cI5T .appactionbutton_PlayButton_3ydig svg {
    color: var(--scl-on-light) !important;
}
.appactionbutton_PlayButtonContainer_1FnJ6.appactionbutton_Green_3cI5T .appactionbutton_PlayButton_3ydig * {
    color: var(--scl-on-light) !important;
    opacity: 1 !important;
    mix-blend-mode: normal !important;
    text-shadow: none !important;
}
.appdetailsplaysection_MenuButton_3qDWQ {
    border-radius: var(--scl-r-m) !important;
}

/* Quick Access */
.quickaccessmenu_Tabs_3Ag1w,
.quickaccessmenu_Title_34nl5,
.quickaccessmenu_PanelOuterNav_2BB6u,
.quickaccessmenu_TabGroupPanel_1QO7b.scrollpanel_ScrollPanel_1CXdi {
    background: var(--scl-page);
}
.quickaccessmenu_Tabs_3Ag1w {
    border-right: 1px solid var(--scl-divider);
}
.quickaccessmenu_Tabs_3Ag1w::after,
.quickaccessmenu_FooterBoxShadow_ISUYE,
.quickaccessmenu_Menu_1gJzx::before,
.quickaccessmenu_Menu_1gJzx::after {
    display: none;
}
.quickaccessmenu_Title_34nl5 {
    color: var(--scl-text-2);
    box-shadow: none;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: .08em;
    text-transform: uppercase;
}
.quickaccessmenu_Tab_1S76C {
    position: relative;
    background: transparent !important;
    color: var(--scl-text-3);
    border-radius: var(--scl-r-l);
    clip-path: none;
}
.quickaccessmenu_Tab_1S76C.quickaccessmenu_Selected_2QHMu {
    color: var(--scl-text);
}
.quickaccessmenu_Tab_1S76C.quickaccessmenu_Selected_2QHMu::after {
    content: "";
    position: absolute;
    left: 3px;
    top: 50%;
    width: 5px;
    height: 5px;
    margin-top: -2.5px;
    border-radius: 50%;
    background: var(--scl-text);
}
.quickaccessmenu_Tab_1S76C.gpfocus {
    background: var(--scl-select) !important;
    color: var(--scl-on-accent) !important;
    transform: none;
}

/* Rows as cards, in Quick Access only */
.quickaccessmenu_TabGroupPanel_1QO7b .gamepaddialog_Field_S-_La {
    border-radius: var(--scl-r-l);
}
.gamepaddialog_Field_S-_La.gamepaddialog_WithBottomSeparatorStandard_3s1Rk::after {
    background: var(--scl-divider);
}
.gamepaddialog_Field_S-_La.gamepaddialog_HighlightOnFocus_wE4V6.gpfocus,
.gamepaddialog_Field_S-_La.gamepaddialog_HighlightOnFocus_wE4V6.gpfocuswithin {
    background: var(--scl-raised) !important;
    border-radius: var(--scl-r-l);
    box-shadow: inset 0 0 0 var(--scl-ring) var(--scl-select);
}
.gamepaddialog_Field_S-_La.gpfocus .gamepaddialog_FieldLabel_3b0U-,
.gamepaddialog_Field_S-_La.gpfocuswithin .gamepaddialog_FieldLabel_3b0U-,
.gamepaddialog_Field_S-_La.gpfocus .gamepaddialog_FieldIcon_1sC68,
.gamepaddialog_Field_S-_La.gpfocuswithin .gamepaddialog_FieldIcon_1sC68 {
    color: var(--scl-text) !important;
}
.gamepaddialog_Field_S-_La .gamepaddialog_FieldDescription_2OJfk {
    color: var(--scl-text-3) !important;
}

/* Steam button menu, with and without a game running: one colour throughout */
.mainmenu_Menu_23IDi,
.mainmenuapprunning_MainMenuAppRunning_1wiEs,
.mainmenuapprunning_NavigationColumn_27FEg,
.mainmenuapprunning_NavigationBox_36vNU,
.mainmenuapprunning_AppColumn_3FAI9,
.controllerconfiguratorsummary_ControllerConfiguratorSummary_3TvBV,
.controllerconfigurator_ControllerConfiguratorMain_APY6j,
.controllerconfigurator_TopSection_20sN9,
.controllerconfigurator_BottomSection_3RsRf {
    background: var(--scl-page) !important;
    border-image: none !important;
    border-color: var(--scl-divider) !important;
}
.mainmenu_FooterBoxShadow_3kHmf,
.mainmenuapprunning_NavigationColumn_27FEg::before {
    display: none;
}
.mainmenu_Item_2w9Tp {
    margin: 0 12px;
    border-radius: var(--scl-r-l);
}
.mainmenu_Item_2w9Tp.gpfocus,
.mainmenuapprunning_NavigationMenuItem_1G0K4.gpfocus {
    background: var(--scl-select) !important;
    color: var(--scl-on-accent) !important;
    box-shadow: none;
    animation: none;
    transform: none;
    border-radius: var(--scl-r-l);
}
.mainmenu_Item_2w9Tp.gpfocus *,
.mainmenuapprunning_NavigationMenuItem_1G0K4.gpfocus * {
    color: var(--scl-on-accent) !important;
    mix-blend-mode: normal !important;
}
.mainmenu_ActiveDot_1uLVH,
.mainmenuapprunning_ActiveDot_13YbV {
    background: var(--scl-text);
}

.gamepadhomerecentgames_RecentGamesBackgroundContainer_QNkOt {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100vh;
}
.gamepadhomerecentgames_RecentGamesBackgroundImages_30D-8,
.gamepadhomerecentgames_RecentGamesBackground_1SRox {
    height: 100%;
}
.gamepadhomerecentgames_RecentGamesBackgroundImage_3Mp8R {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center top;
}

/* Unselected 2:3 covers show their top two-thirds as a square, dropped to the bottom line.
   Only paint changes, so Steam's own scrolling and spacing stay intact. */
.gamepadhomerecentgames_RecentGamesInnerContainer_282X0 .appportrait_Portrait_1Pf6J {
    clip-path: inset(-60px round calc(10px * var(--scs-k, 1)));
    transition: transform var(--scl-fast) ease-out, clip-path var(--scl-fast) ease-out;
}
.gamepadhomerecentgames_RecentGamesInnerContainer_282X0 .appportrait_Portrait_1Pf6J:not(.gpfocus):not(:focus) {
    clip-path: inset(0 0 33.333% 0 round calc(10px * var(--scs-k, 1)));
    transform: translateY(33.333%) !important;
}
`;

/** Names this plugin looks for in Steam's pages: group, its readable name, and the old class name. */
export const FIND: [string, string, string][] = [["contextMenu", "Arrow", "gamepadcontextmenu_Arrow_2EDBb"], ["contextMenu", "BasicContextMenuContainer", "gamepadcontextmenu_BasicContextMenuContainer_2ZDB6"], ["contextMenu", "BasicContextMenuHeader", "gamepadcontextmenu_BasicContextMenuHeader_2Jp8B"], ["contextMenu", "ContextMenuSeparator", "gamepadcontextmenu_ContextMenuSeparator_1KL6n"], ["contextMenu", "Destructive", "gamepadcontextmenu_Destructive_3aIFv"], ["contextMenu", "Emphasis", "gamepadcontextmenu_Emphasis_1viOG"], ["contextMenu", "Focused", "gamepadcontextmenu_Focused_X813r"], ["contextMenu", "Positive", "gamepadcontextmenu_Positive_2gJWj"], ["contextMenu", "Selected", "gamepadcontextmenu_Selected_1PnET"], ["contextMenu", "SubMenu", "gamepadcontextmenu_SubMenu_1_tPN"], ["contextMenu", "active", "gamepadcontextmenu_active_2Pk-x"], ["contextMenu", "contextMenuContents", "gamepadcontextmenu_contextMenuContents_sIgB-"], ["contextMenu", "contextMenuItem", "gamepadcontextmenu_contextMenuItem_1sdvo"], ["dialog", "BasicTextInput", "gamepaddialog_BasicTextInput_3GCBi"], ["dialog", "Button", "gamepaddialog_Button_1kn70"], ["dialog", "Disabled", "gamepaddialog_Disabled_1pmyx"], ["dialog", "FieldChildren", "gamepaddialog_FieldChildren_14_HB"], ["dialog", "FieldDescription", "gamepaddialog_FieldDescription_2OJfk"], ["dialog", "FieldIcon", "gamepaddialog_FieldIcon_1sC68"], ["dialog", "FieldLabel", "gamepaddialog_FieldLabel_3b0U-"], ["dialog", "Field", "gamepaddialog_Field_S-_La"], ["dialog", "Field", "gamepaddialog_Field_eKmEX"], ["dialog", "GamepadDialogContent", "gamepaddialog_GamepadDialogContent_3joNk"], ["dialog", "HighlightOnFocus", "gamepaddialog_HighlightOnFocus_2HFrm"], ["dialog", "HighlightOnFocus", "gamepaddialog_HighlightOnFocus_wE4V6"], ["dialog", "LabelFieldValue", "gamepaddialog_LabelFieldValue_5Mylh"], ["dialog", "ModalPosition", "gamepaddialog_ModalPosition_30VHl"], ["dialog", "On", "gamepaddialog_On_3ld7T"], ["dialog", "ToggleRail", "gamepaddialog_ToggleRail_2JtC3"], ["dialog", "ToggleRail", "gamepaddialog_ToggleRail_2bl0i"], ["dialog", "ToggleSwitch", "gamepaddialog_ToggleSwitch_3__OD"], ["dialog", "Toggle", "gamepaddialog_Toggle_24G4g"], ["dialog", "Toggle", "gamepaddialog_Toggle_9Ql-o"], ["dialog", "WithBottomSeparatorStandard", "gamepaddialog_WithBottomSeparatorStandard_3s1Rk"], ["page", "DialogBackground", "gamepadpage_DialogBackground_2msTK"], ["page", "GamepadPage", "gamepadpage_GamepadPage_2FqpD"], ["slider", "DefaultValueTickContainer", "gamepadslider_DefaultValueTickContainer_23F6A"], ["slider", "Icon", "gamepadslider_Icon_21uKi"], ["slider", "SliderControlWithIcon", "gamepadslider_SliderControlWithIcon_2M8Pt"], ["slider", "SliderControl", "gamepadslider_SliderControl_3o137"], ["slider", "SliderHandleContainer", "gamepadslider_SliderHandleContainer_1pQZi"], ["slider", "SliderHandle", "gamepadslider_SliderHandle_2yVKj"], ["slider", "SliderNotchContainer", "gamepadslider_SliderNotchContainer_2N-a5"], ["slider", "SliderNotchLabel", "gamepadslider_SliderNotchLabel_u_sH1"], ["slider", "SliderNotchTick", "gamepadslider_SliderNotchTick_Fv1Ht"], ["slider", "SliderNotchTick", "gamepadslider_SliderNotchTick_u8QEa"], ["slider", "SliderTrack", "gamepadslider_SliderTrack_2_vG6"], ["slider", "SliderTrack", "gamepadslider_SliderTrack_Mq25N"], ["slider", "TickActive", "gamepadslider_TickActive_1gnUV"], ["slider", "TickActive", "gamepadslider_TickActive_j418S"], ["bars", "Header", "header_Header_1E_SL"], ["mainMenu", "ActiveDot", "mainmenu_ActiveDot_1uLVH"], ["mainMenu", "Active", "mainmenu_Active_10bq5"], ["mainMenu", "Container", "mainmenu_Container_3vzvO"], ["mainMenu", "FooterBoxShadow", "mainmenu_FooterBoxShadow_3kHmf"], ["mainMenu", "ItemIcon", "mainmenu_ItemIcon_3xZ3Z"], ["mainMenu", "ItemLabel", "mainmenu_ItemLabel_3x-ZK"], ["mainMenu", "Item", "mainmenu_Item_2w9Tp"], ["mainMenu", "Menu", "mainmenu_Menu_23IDi"], ["mainMenu", "Open", "mainmenu_Open_3apLK"], ["mainMenu", "RunnningAppSeparator", "mainmenu_RunnningAppSeparator_33RkH"], ["mainMenu", "ActiveDot", "mainmenuapprunning_ActiveDot_13YbV"], ["mainMenu", "Active", "mainmenuapprunning_Active_1jG8i"], ["mainMenu", "AppColumn", "mainmenuapprunning_AppColumn_3FAI9"], ["mainMenu", "CurrentGameLogo", "mainmenuapprunning_CurrentGameLogo_3V3VK"], ["mainMenu", "FocusedColumn", "mainmenuapprunning_FocusedColumn_lz9Db"], ["mainMenu", "MainMenuAppRunning", "mainmenuapprunning_MainMenuAppRunning_1wiEs"], ["mainMenu", "NavigationBox", "mainmenuapprunning_NavigationBox_36vNU"], ["mainMenu", "NavigationColumn", "mainmenuapprunning_NavigationColumn_27FEg"], ["mainMenu", "NavigationMenuItem", "mainmenuapprunning_NavigationMenuItem_1G0K4"], ["quick", "Container", "quickaccessmenu_Container_3DHXr"], ["quick", "FooterBoxShadow", "quickaccessmenu_FooterBoxShadow_ISUYE"], ["quick", "HeaderAndFooterVisible", "quickaccessmenu_HeaderAndFooterVisible_2m0zl"], ["quick", "KeyboardButton", "quickaccessmenu_KeyboardButton_1RN_U"], ["quick", "Menu", "quickaccessmenu_Menu_1gJzx"], ["quick", "PanelOuterNav", "quickaccessmenu_PanelOuterNav_2BB6u"], ["quick", "QuickAccessMenu", "quickaccessmenu_QuickAccessMenu_V0cr-"], ["quick", "Selected", "quickaccessmenu_Selected_2QHMu"], ["quick", "TabContentColumn", "quickaccessmenu_TabContentColumn_2z5NL"], ["quick", "TabGroupPanel", "quickaccessmenu_TabGroupPanel_1QO7b"], ["quick", "Tab", "quickaccessmenu_Tab_1S76C"], ["quick", "Tabs", "quickaccessmenu_Tabs_3Ag1w"], ["quick", "Title", "quickaccessmenu_Title_34nl5"], ["volume", "VolumePopin", "audio_VolumePopin_2iUUM"], ["volume", "VolumePopinHidden", "audio_VolumePopinHidden_1OwmL"], ["volume", "VolumeSliderPosition", "audio_VolumeSliderPosition_1_hv3"]];

/** What those old names are called in Steam of 1 January 2027, for when no newer list can be had. */
export const NOW: Record<string, string> = {
  "actionbuttonlegenditem_ActionButtonLabel_31Jnn": "s041b-98ijs-",
  "appactionbutton_ButtonText_33cnX": "YlC8r-Sh-6g-",
  "appactionbutton_Green_3cI5T": "ylRSLFomuFU-",
  "appactionbutton_PlayButtonContainer_1FnJ6": "-hiWGIFEsJs-",
  "appactionbutton_PlayButton_3ydig": "KdVXoRuMVqo-",
  "appdetails_ScrollContainer_2l416": "shMQ9aPAAXY-",
  "appdetailsoverview_Container_27RcN": "e7kJUePEtDg-",
  "appdetailsplaysection_MenuButton_3qDWQ": "_9bDYflwE-1c-",
  "appportrait_LibraryItemBox_WYgDg": "_8yMpZzQWXLQ-",
  "appportrait_Message_3CRLA": "_7binBMtXv2E-",
  "appportrait_Portrait_1Pf6J": "rAPr2sikM5g-",
  "audio_VolumePopinHidden_1OwmL": "_33cZ0OekOM8-",
  "audio_VolumePopin_2iUUM": "WcupY86KdX0-",
  "audio_VolumeSliderPosition_1_hv3": "aQtP3qzAJx0-",
  "basicappdetailssectionstyler_AppActionButton_QsZdW": "_6zRTHazBDxM-",
  "basicappdetailssectionstyler_PlaySection_3scbH": "XzQVNZx-stM-",
  "basicgamecarousel_BasicGameCarouselItem_3YYQ9": "fM-KufRuWbQ-",
  "basicgamecarousel_BasicGameCarousel_3MdH5": "eOVDqb2TKgI-",
  "basicgamecarousel_CarouselGameLabelWrapper_ZkD6W": "bxuznikjijI-",
  "basicgamecarousel_CarouselGameLabel_3CKji": "t6zEpkXPr10-",
  "basicgamecarousel_SubMessage_1BtXg": "fm-HkOElLLc-",
  "basicgamecarousel_TextBoxCarouselContents_3bvCH": "vBiGF8lDUsk-",
  "controllerconfigurator_BottomSection_3RsRf": "NHXiw6qft7c-",
  "controllerconfigurator_ControllerConfiguratorMain_APY6j": "Q64pj49RJlQ-",
  "controllerconfigurator_TopSection_20sN9": "Jp6TVvPw4kc-",
  "controllerconfiguratorsummary_ControllerConfiguratorSummary_3TvBV": "PltMFVlmzCs-",
  "focusring_FocusRing_1IZrQ": "bXqaBMkoZYQ-",
  "footer_BasicFooter_3T1iF": "_7byyHZsSfW4-",
  "gamepadcontextmenu_Arrow_2EDBb": "DhXuCxvuF58-",
  "gamepadcontextmenu_BasicContextMenuContainer_2ZDB6": "MTKb4J7AMgY-",
  "gamepadcontextmenu_BasicContextMenuHeader_2Jp8B": "q3pFgCOI2yI-",
  "gamepadcontextmenu_ContextMenuSeparator_1KL6n": "kn3J3BWkqGc-",
  "gamepadcontextmenu_Destructive_3aIFv": "POMfRmARNdU-",
  "gamepadcontextmenu_Emphasis_1viOG": "XIMPVrkcMWM-",
  "gamepadcontextmenu_Focused_X813r": "I9gEZvVo2Eg-",
  "gamepadcontextmenu_Positive_2gJWj": "MgaegAYKrxw-",
  "gamepadcontextmenu_Selected_1PnET": "o-m6qQ4jCNo-",
  "gamepadcontextmenu_SubMenu_1_tPN": "jz-34Yr9NBQ-",
  "gamepadcontextmenu_active_2Pk-x": "KeQUqD1Sdrg-",
  "gamepadcontextmenu_contextMenuContents_sIgB-": "OFr-eEHnljA-",
  "gamepadcontextmenu_contextMenuItem_1sdvo": "O19fZ13-A5w-",
  "gamepaddialog_BasicTextInput_3GCBi": "UyZdvt4zZpI-",
  "gamepaddialog_Button_1kn70": "VCubv9Yx4Q0-",
  "gamepaddialog_Disabled_1pmyx": "tZJ0p3KkoMw-",
  "gamepaddialog_FieldDescription_2OJfk": "_7IQ7dO6JJsQ-",
  "gamepaddialog_FieldIcon_1sC68": "-mv7APUvgY0-",
  "gamepaddialog_FieldLabel_3b0U-": "ApdBYSq-TZo-",
  "gamepaddialog_Field_S-_La": "kwxrGJQL5-4-",
  "gamepaddialog_GamepadDialogContent_3joNk": "lEqqqt0n--k-",
  "gamepaddialog_HighlightOnFocus_wE4V6": "ypXE1Kh2LZY-",
  "gamepaddialog_LabelFieldValue_5Mylh": "ls-795tDYbY-",
  "gamepaddialog_ModalPosition_30VHl": "_4UYxIKgcQq4-",
  "gamepaddialog_On_3ld7T": "kYWJ-fTvdPQ-",
  "gamepaddialog_ToggleRail_2JtC3": "mF7P-GaWW84-",
  "gamepaddialog_ToggleSwitch_3__OD": "MGJwtg4H5Gw-",
  "gamepaddialog_Toggle_24G4g": "afIqIzaVohw-",
  "gamepaddialog_WithBottomSeparatorStandard_3s1Rk": "CF7n8ePpMiI-",
  "gamepadhome_ScrollArea_3PhGY": "DaA-L7ruhkI-",
  "gamepadhome_TabbedContent_cE1Sa": "tnXUD5b4-eI-",
  "gamepadhomerecentgames_RecentGamesBackgroundContainer_QNkOt": "Ii-H-52Dzjw-",
  "gamepadhomerecentgames_RecentGamesBackgroundImage_3Mp8R": "_--wf8MurgEk-",
  "gamepadhomerecentgames_RecentGamesBackgroundImages_30D-8": "PNqI-7IfIqw-",
  "gamepadhomerecentgames_RecentGamesBackground_1SRox": "UEe4OXX8XVo-",
  "gamepadhomerecentgames_RecentGamesHeader_35iRe": "ErgydTLYErw-",
  "gamepadhomerecentgames_RecentGamesInnerContainer_282X0": "_4Lb5ZR7PF1g-",
  "gamepadlibrary_GamepadLibrary_ZBBhe": "g6lu19dQygE-",
  "gamepadpage_DialogBackground_2msTK": "_17-NpD8qRAE-",
  "gamepadpage_GamepadPage_2FqpD": "zzZHPq5ySQ8-",
  "gamepadslider_DefaultValueTickContainer_23F6A": "fabcIwFUsS8-",
  "gamepadslider_Icon_21uKi": "y7Fyqdbk0WM-",
  "gamepadslider_SliderControl_3o137": "HsioiS8tolM-",
  "gamepadslider_SliderHandleContainer_1pQZi": "_0-HS3A7ajm4-",
  "gamepadslider_SliderHandle_2yVKj": "_1MCEBwX9aDk-",
  "gamepadslider_SliderNotchContainer_2N-a5": "MG-bKpXBaVY-",
  "gamepadslider_SliderNotchLabel_u_sH1": "lIytNTWn4Pk-",
  "gamepadslider_SliderNotchTick_Fv1Ht": "_8QUbXerP35s-",
  "gamepadslider_SliderTrack_Mq25N": "bhfWNpXbH4Q-",
  "gamepadslider_TickActive_1gnUV": "Bn3jk5M5rr0-",
  "gamepadtabbedpage_GamepadTabbedPage_3IBLc": "zlF-Nsad4p4-",
  "gamepadtabbedpage_Selected_3Gp1b": "PCyR5hQQwH4-",
  "gamepadtabbedpage_TabCount_1ui4I": "_9ePNrYr6PfY-",
  "gamepadtabbedpage_TabHeaderRowWrapper_2Jobs": "k18sWxCDbgs-",
  "gamepadtabbedpage_Tab_3eEbS": "ClGEWqq4TSI-",
  "gamepadui_BasicHome_3LYP1": "Atj4xeM5i3U-",
  "gamepadui_OpaqueBackground_b084m": "_0ndGx7c-LXc-",
  "header_HeaderItem_2HnVd": "b2KPbm3TAf0-",
  "header_Header_1E_SL": "fWRX0yh9hj0-",
  "libraryassetimage_Container_1R9r2": "pkvzFzigwfA-",
  "libraryassetimage_GreyBackground_2E7G8": "dm2610l2nmE-",
  "libraryassetimage_Image_24_Au": "K8IaOsBnrKc-",
  "mainmenu_ActiveDot_1uLVH": "qoFVlqx8dbI-",
  "mainmenu_Active_10bq5": "WgvoAYtkUc0-",
  "mainmenu_Container_3vzvO": "vmUN9Pgmwks-",
  "mainmenu_FooterBoxShadow_3kHmf": "_6tf-xUSaQ6s-",
  "mainmenu_ItemIcon_3xZ3Z": "Ky5f7imkfko-",
  "mainmenu_ItemLabel_3x-ZK": "niyvQOS3y0E-",
  "mainmenu_Item_2w9Tp": "K8qCeOKfwRI-",
  "mainmenu_Menu_23IDi": "cTzdmBsj0u8-",
  "mainmenu_Open_3apLK": "Hba2RJde8ao-",
  "mainmenu_RunnningAppSeparator_33RkH": "d0o5myY7dEI-",
  "mainmenuapprunning_ActiveDot_13YbV": "_-7xYaXeQDEY-",
  "mainmenuapprunning_AppColumn_3FAI9": "phRmOfd9fks-",
  "mainmenuapprunning_CurrentGameLogo_3V3VK": "_4PE5OS2tbGk-",
  "mainmenuapprunning_FocusedColumn_lz9Db": "NEct4UR5Zgs-",
  "mainmenuapprunning_MainMenuAppRunning_1wiEs": "zT1JvftqEEg-",
  "mainmenuapprunning_NavigationBox_36vNU": "EcBHdggO3xA-",
  "mainmenuapprunning_NavigationColumn_27FEg": "RdBSsYl-aoM-",
  "mainmenuapprunning_NavigationMenuItem_1G0K4": "IPKWJkwOuVw-",
  "quickaccessmenu_Container_3DHXr": "z-7owsLBLxU-",
  "quickaccessmenu_FooterBoxShadow_ISUYE": "zPKBLLssmN4-",
  "quickaccessmenu_HeaderAndFooterVisible_2m0zl": "h7ZbQBsAv-E-",
  "quickaccessmenu_KeyboardButton_1RN_U": "LXhZzzzRD0Y-",
  "quickaccessmenu_Menu_1gJzx": "kJMfcnIo664-",
  "quickaccessmenu_PanelOuterNav_2BB6u": "rh1qtZZfYpM-",
  "quickaccessmenu_QuickAccessMenu_V0cr-": "QC-urYkMmYw-",
  "quickaccessmenu_Selected_2QHMu": "B6ml0O2d8aA-",
  "quickaccessmenu_TabContentColumn_2z5NL": "_2z5NLWXYyRbqbrFDD718Y_",
  "quickaccessmenu_TabGroupPanel_1QO7b": "n-PUfsImslU-",
  "quickaccessmenu_Tab_1S76C": "TjZx2D7-FNc-",
  "quickaccessmenu_Tabs_3Ag1w": "l4IWPS38dy4-",
  "quickaccessmenu_Title_34nl5": "ldDpFgRYF7Q-",
  "scrollpanel_ScrollPanel_1CXdi": "_57zTbik3FTE-"
};
