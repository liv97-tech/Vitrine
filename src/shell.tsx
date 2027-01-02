import { ReactNode, createContext } from 'react';

/*
 * Plugins such as SteamGridDB reach into Steam's pages: they wrap the page, then what it returns, and copy the type of that (`wrapReactType`).
 * Steam has an object there, which can be copied. A class or a function can't, and then React gives up on all of Steam, with error 130 on every
 * page. Which plugin comes first changes with each start. So this plugin's pages always return one of these: a copy of it still works, and
 * whatever is hung on it is never called. It has no `type` of its own: by that Unifideck and TabMaster see that this isn't Steam's page, and leave it alone.
 */
const Nothing = createContext(0);
export const shell = (children: ReactNode) => <Nothing.Provider value={0}>{children}</Nothing.Provider>;
