/**
 * Friends and chats in Quick Access, as Steam shows them there: the list on the left, the messages beside it. Only colours, corners and sides:
 * Steam keeps its boxes, and what each of them does. These names are Steam's own words in its chat, the same in every version so far.
 */
const LIGHT = 'rgba(255,255,255,.14)', FAINT = 'rgba(255,255,255,.72)';
export function chatCss(): string {
  const r = (n: number) => `calc(${n}px * var(--scs-k, 1))`, pill = (n: number) => `min(${n}px, var(--scs-pill-r, 99px))`;
  const at = '[data-scs-float="card"]:not(#scs):not(#scs):not(#scs):not(#scs) .friendsui-container', alone = `[data-scs-quick]:not([data-scs-wide]) ${at}`, msg = `${at} .ChatMessageBlock`, mine = `${msg}:has(> .msg.isCurrentUser, > * > .msg.isCurrentUser, .ChatSpeaker.isCurrentUser)`;
  return `
/* Steam fades the side you aren't in to less than half and writes who is offline in dark grey. That is for black, on glass it can't be read. */
${at} .FriendsAndChatsFocusWithin .friendlist > *, ${at}.FriendsAndChatsFocusWithin .friendlist > *, ${at} .SteamDeckChats .multiChatDialog > * { opacity: 1 !important; }
${at} .TabPanelHeader, ${at} .groupName, ${at} .groupCount, ${at} .chatRoomName { color: rgba(255,255,255,.94) !important; }
${at} .friend .labelHolder.offline > :first-child, ${at} .friend .labelHolder.offline > :first-child * { color: rgba(255,255,255,.94) !important; }
${at} .friend .labelHolder.offline > :not(:first-child), ${at} .friend .labelHolder.offline > :not(:first-child) * { color: rgba(255,255,255,.76) !important; }
${at} .friend.gpfocus .labelHolder > :first-child * { color: #fff !important; }
${at} .labelHolder, ${at} .labelHolder *, ${at} .TabPanelHeader { text-shadow: 0 1px 3px rgba(0,0,0,.35) !important; }
${at} .friend.offline .avatarHolder img.avatar { filter: brightness(.88) saturate(.8) !important; }
/* L1 and R1 go on working, only their signs are gone. */
${at} .FriendsListSteamDeckTabs > :not(.FriendsListTab) { display: none !important; }
${at} .FriendsListSteamDeckTabs { justify-content: space-evenly !important; }
/* Without a chat the list is as wide as the panel, and its name stands where that of every other page does. */
${alone} .FriendsListAndChatsSteamDeck > :has(> .friendlist), ${alone} .friendlist, ${alone} .friendlist > *, ${alone} .FriendsListTabPanel { width: 100% !important; min-width: 0 !important; max-width: 100% !important; }
${alone} .FriendsListAndChatsSteamDeck > :has(> .friendlist) { flex: 1 0 100% !important; }
/* Steam pulls the whole page up a little, below a line of its own that isn't there in the card. */
[data-scs-float="card"]:not(#scs):not(#scs):not(#scs) .tab_Friends { margin-top: 0 !important; }
/* No line of shadow below the icons, which Steam draws while you are in the list. */
${['.friendlist', '.friendListHeaderContainer', '.FriendsListSteamDeckTopSection', '.FriendsListSteamDeckTabs', '.FriendsListTabPanelContainer', '.FriendsListTabPanel'].flatMap((x) => ['', '::before', '::after'].map((e) => `${at} ${x}${e}`)).join(', ')} { box-shadow: none !important; border-color: transparent !important; background: none !important; }
${at} .FriendsListTabPanelContainer div:empty:not([class*="vatar"]):not([role]), ${at} .FriendsListTabPanelContainer ~ div:empty { background-image: none !important; }
/* Steam lights up what is selected in its old grey blue for half a second. */
${at} :is(.favoriteElement, .friend, .groupName, .ChatRoomListGroupItem, .ChatRoomListGroupItem_header, .SortByRecent, .FriendsListTab) { animation: none !important; }
${at} .friendlist :is(.favoriteElement, .friend, .groupName, .ChatRoomListGroupItem) { border-radius: ${r(14)} !important; }
${at} .friendlist :is(.favoriteElement:is(.gpfocus, .gpfocuswithin), .friend.gpfocus, .groupName.gpfocus, .ChatRoomListGroupItem:is(.gpfocus, .gpfocuswithin)) { background: rgba(255,255,255,.18) !important; clip-path: inset(0 7px round ${r(14)}); }
${at} .friendlist .favoriteElement .friend { background: none !important; }
/* Who is there has a dot on the picture, instead of a strip beside it. */
${at} .avatarHolder::after { display: none !important; }
${at} .avatarHolder .avatarStatus { left: auto !important; top: auto !important; right: -3px !important; bottom: -3px !important; width: 9px !important; height: 9px !important; min-height: 0 !important; max-height: none !important; border-radius: 50% !important; background: #fff !important; box-shadow: 0 0 0 2px rgba(20,16,30,.55) !important; }
${at} .avatarHolder.ingame .avatarStatus { background: #7BE06A !important; }
${at} .avatarHolder.offline .avatarStatus { display: none !important; }
${at} .FriendsListTab svg { color: #fff !important; fill: #fff !important; opacity: .72; }
${at} .FriendsListTab.Active svg, ${at} .FriendsListTab.gpfocus svg { opacity: 1; }
${at} :is(.chatHeader, .chatHeader.gpfocuswithin) { transition: none !important; border-color: transparent !important; box-shadow: none !important; background: none !important; }
${at} .chatHeader > *:not(.RightSideButtonContainer), ${at} .chatHeader .no-drag { background-color: transparent !important; background-image: none !important; box-shadow: none !important; }
${at} .chatHeader > .gpfocus:not(.RightSideButtonContainer) { background-color: rgba(255,255,255,.18) !important; border-radius: ${r(14)} !important; }
${at} .chatHeader + *, ${at} .ChatRoomGroupDialog_contents { box-shadow: none !important; border-top-color: rgba(255,255,255,.12) !important; }
${at} .chatBody > div:empty, ${at} .chatBody > :not(.chatStack) > div:empty, ${at} .ChatHistorySelector { background: none !important; box-shadow: none !important; }
${at} .chatBody::before, ${at} .chatBody::after, ${at} .FriendChatTypingNotification { background: none !important; box-shadow: none !important; }
${at} .RightSideButtonContainer { height: auto !important; box-sizing: border-box !important; flex: none !important; padding: 0 10px 0 12px !important; align-items: center !important; align-self: stretch; display: flex !important; }
${at} :is(.FriendActionsButton, .inviteAnotherFriendButton) { background: ${LIGHT} !important; border-radius: ${pill(14)} !important; box-shadow: var(--scs-rim); }
${at} :is(.FriendActionsButton, .inviteAnotherFriendButton).gpfocus { background: #fff !important; }
${at} :is(.FriendActionsButton, .inviteAnotherFriendButton) svg { color: #fff !important; }
${at} :is(.FriendActionsButton, .inviteAnotherFriendButton).gpfocus svg { color: #111 !important; }
${at} .msg.timeDivision { color: ${FAINT} !important; text-transform: none !important; }
${at} .msg.timeDivision :is(.horizDivider, .preHorizDivider) { background: rgba(255,255,255,.16) !important; }
${msg} { display: flex; flex-direction: column; align-items: flex-start; margin-bottom: 8px; padding-right: 10px; box-sizing: border-box; }
${mine} { align-items: flex-end; }
${msg} .msg:not(.timeDivision) { width: fit-content !important; max-width: 78% !important; box-sizing: border-box; margin: 2px 0 0 !important; padding: 7px 13px !important; background: rgba(12,12,20,.38) !important; border-radius: ${r(16)} !important; color: #fff !important; }
${msg} .msg.isCurrentUser:not(.timeDivision) { background: rgba(255,255,255,.9) !important; color: #14141a !important; }
${msg} .msg.isCurrentUser .msgText { color: #14141a !important; }
${msg} .msg.EmojiOnly { background: none !important; padding: 0 !important; }
${msg} :is(.speakerTimeStamp, .FriendChatTimeStamp) { color: ${FAINT} !important; background: none !important; }
${at} .chatEntry form { background: ${LIGHT} !important; border-radius: ${pill(23)} !important; box-shadow: var(--scs-rim) !important; overflow: hidden; }
${at} .chatEntry textarea { background: none !important; border-color: transparent !important; box-shadow: none !important; color: #fff !important; padding-left: 18px !important; }
${at} .chatEntry form:has(textarea:is(.gpfocus, :focus)) { background: rgba(255,255,255,.22) !important; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.75) !important; }
${at} .chatEntry textarea::placeholder { color: ${FAINT} !important; }
${at} .chatEntry button { background: none !important; box-shadow: none !important; }
${at} .chatEntry button.gpfocus { background: #fff !important; border-radius: ${pill(23)} !important; }
${at} .chatEntry button.gpfocus svg { color: #111 !important; }`;
}
