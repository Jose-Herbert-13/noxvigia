import {registrySheets,tenantSheets} from './server.mjs';
import {reduceRegistry} from './tenancy.mjs';
export const readRegistry = async()=>reduceRegistry(await registrySheets().readEvents());
export const appendRegistry = async event=>registrySheets().appendEvent(event);
export const recordsFor = c=>tenantSheets(c.sheetId);
