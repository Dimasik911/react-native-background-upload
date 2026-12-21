// @flow
/**
 * Handles HTTP background file uploads from an iOS or Android device.
 */
import { NativeModules, DeviceEventEmitter } from 'react-native';

export type UploadEvent = 'progress' | 'error' | 'completed' | 'cancelled';

export type UploadStatus = {
  id: string,
  progress: number,
  state: 'pending' | 'running' | 'cancelling',
  bytesSent: number,
  totalBytes: number,
};

export type NotificationArgs = {
  enabled: boolean,
};

export type StartUploadArgs = {
  url: string,
  path: string,
  method?: 'PUT' | 'POST',
  // Optional, because raw is default
  type?: 'raw' | 'multipart',
  // This option is needed for multipart type
  field?: string,
  customUploadId?: string,
  // parameters are supported only in multipart type
  parameters?: { [string]: string },
  headers?: Object,
  notification?: NotificationArgs,
};

const NativeModule =
  NativeModules.VydiaRNFileUploader || NativeModules.RNFileUploader; // iOS is VydiaRNFileUploader and Android is RNFileUploader
const eventPrefix = 'RNFileUploader-';

// for IOS, register event listeners or else they don't fire on DeviceEventEmitter
if (NativeModules.VydiaRNFileUploader) {
  NativeModule.addListener(eventPrefix + 'progress');
  NativeModule.addListener(eventPrefix + 'error');
  NativeModule.addListener(eventPrefix + 'cancelled');
  NativeModule.addListener(eventPrefix + 'completed');
}

/*
Gets file information for the path specified.
Example valid path is:
  Android: '/storage/extSdCard/DCIM/Camera/20161116_074726.mp4'
  iOS: 'file:///var/mobile/Containers/Data/Application/3C8A0EFB-A316-45C0-A30A-761BF8CCF2F8/tmp/trim.A5F76017-14E9-4890-907E-36A045AF9436.MOV;

Returns an object:
  If the file exists: {extension: "mp4", size: "3804316", exists: true, mimeType: "video/mp4", name: "20161116_074726.mp4"}
  If the file doesn't exist: {exists: false} and might possibly include name or extension

The promise should never be rejected.
*/
export const getFileInfo = (path: string): Promise<Object> => {
  return NativeModule.getFileInfo(path).then(data => {
    if (data.size) {
      // size comes back as a string on android so we convert it here.  if it's already a number this won't hurt anything
      data.size = +data.size;
    }
    return data;
  });
};

/*
Starts uploading a file to an HTTP endpoint.
Options object:
{
  url: string.  url to post to.
  path: string.  path to the file on the device
  headers: hash of name/value header pairs
  method: HTTP method to use.  Default is "POST"
  notification: hash for customizing tray notifiaction
    enabled: boolean to enable/disabled notifications, true by default.
}

Returns a promise with the string ID of the upload.  Will reject if there is a connection problem, the file doesn't exist, or there is some other problem.

It is recommended to add listeners in the .then of this promise.

*/
export const startUpload = (options: StartUploadArgs): Promise<string> =>
  NativeModule.startUpload(options);

/*
Cancels active upload by string ID of the upload.

Upload ID is returned in a promise after a call to startUpload method,
use it to cancel started upload.

Event "cancelled" will be fired when upload is cancelled.

Returns a promise with boolean true if operation was successfully completed.
Will reject if there was an internal error or ID format is invalid.

*/
export const cancelUpload = (cancelUploadId: string): Promise<boolean> => {
  if (typeof cancelUploadId !== 'string') {
    return Promise.reject(new Error('Upload ID must be a string'));
  }
  return NativeModule.cancelUpload(cancelUploadId);
};

/*
Sets the network timeout, in seconds (a positive integer), for uploads started after this call.
  iOS: request timeout (time without data transferred) of the upload requests and of the background session.
  Android: connect, write and read timeouts of the HTTP client (per-upload connectTimeout / writeTimeout /
  readTimeout options still take precedence).

Returns a promise with boolean true. Rejects if the value is not a positive integer.
*/
export const setNetworkTimeout = (seconds: number): Promise<boolean> => {
  if (!Number.isInteger(seconds) || seconds <= 0) {
    return Promise.reject(
      new Error('Timeout must be a positive integer (seconds)'),
    );
  }
  return NativeModule.setNetworkTimeout(seconds);
};

const MESSAGE_KEYS = ['message', 'error', 'detail', 'error_description', 'title', 'errors'];
const MAX_MESSAGE_LENGTH = 500;

const messageFromValue = (value: any, depth: number = 0): string | null => {
  if (typeof value === 'string') {
    return value.trim() || null;
  }
  if (depth >= 3 || value === null || typeof value !== 'object') {
    return null;
  }
  if (Array.isArray(value)) {
    const parts = value.map(item => messageFromValue(item, depth + 1)).filter(Boolean);
    return parts.length ? parts.join('; ') : null;
  }
  for (const key of MESSAGE_KEYS) {
    if (!(key in value)) {
      continue;
    }
    const nested = value[key];
    // validation errors are often a map: { errors: { field: ['message'] } }
    const message =
      key === 'errors' && nested && typeof nested === 'object' && !Array.isArray(nested)
        ? messageFromValue(Object.values(nested), depth + 1)
        : messageFromValue(nested, depth + 1);
    if (message) {
      return message;
    }
  }
  return null;
};

/*
Extracts a human readable message from a response body sent by the back end:
  JSON: the first of message / error / detail / error_description / title / errors
  plain text: the text itself (up to 500 characters)
Returns null if there is no message (empty body, HTML page, JSON without a message field...).
*/
export const extractServerMessage = (responseBody: any): string | null => {
  if (typeof responseBody !== 'string' || !responseBody.trim()) {
    return null;
  }
  const body = responseBody.trim();
  let message;
  try {
    message = messageFromValue(JSON.parse(body));
  } catch (e) {
    message = body.startsWith('<') ? null : body; // not JSON: plain text, but not an HTML error page
  }
  if (message && message.length > MAX_MESSAGE_LENGTH) {
    message = message.slice(0, MAX_MESSAGE_LENGTH) + '…';
  }
  return message;
};

// Adds `serverMessage` to error / completed events, and makes `error` the back end's message when there is one.
const withServerMessage = (eventType: UploadEvent, data: any) => {
  if (!data || (eventType !== 'error' && eventType !== 'completed')) {
    return data;
  }
  const serverMessage = extractServerMessage(data.responseBody);
  const result = { ...data, serverMessage };
  if (eventType === 'error' && serverMessage) {
    result.error = serverMessage;
  }
  return result;
};

/*
Listens for the given event on the given upload ID (resolved from startUpload).
If you don't supply a value for uploadId, the event will fire for all uploads.
Events (id is always the upload ID):
  progress - { id: string, progress: int (0-100) }
  error - { id: string, error: string, serverMessage: string | null, responseCode?: number, responseBody?: string | null, responseHeaders?: {} }
    `error` is the message sent by the back end when the server answered with an error status (4xx/5xx), otherwise the
    native error text. `responseCode` / `responseBody` / `responseHeaders` are only present for server responses.
  cancelled - { id: string, error: string }
  completed - { id: string, responseCode: number, responseBody: string | null, responseHeaders: {}, serverMessage: string | null }
*/
export const addListener = (
  eventType: UploadEvent,
  uploadId: string,
  listener: Function,
) => {
  return DeviceEventEmitter.addListener(eventPrefix + eventType, data => {
    if (!uploadId || !data || !data.id || data.id === uploadId) {
      listener(withServerMessage(eventType, data));
    }
  });
};

/*
Gets the status of an active upload by its string ID.

Resolves with an object, or null if there is no active upload with that ID
(it never started, or already completed / errored / was cancelled):
  { id: string, progress: number (0-100), state: 'pending' | 'running' | 'cancelling', bytesSent: number, totalBytes: number }

Will reject if ID format is invalid.
*/
export const getUploadById = (uploadId: string): Promise<UploadStatus | null> => {
  if (typeof uploadId !== 'string') {
    return Promise.reject(new Error('Upload ID must be a string'));
  }
  return NativeModule.getUploadById(uploadId);
};

/*
Gets the statuses of all active uploads.

Resolves with an array of the same objects as getUploadById (empty if nothing is uploading).
*/
export const getUploadsList = (): Promise<Array<UploadStatus>> =>
  NativeModule.getUploadsList();

export default {
  startUpload,
  cancelUpload,
  addListener,
  getFileInfo,
  getUploadById,
  getUploadsList,
  setNetworkTimeout,
  extractServerMessage,
};
