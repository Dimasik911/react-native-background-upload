declare module "react-native-background-upload" {
    import type { EventSubscription } from 'react-native';

    export interface EventData {
        id: string;
    }

    export interface ProgressData extends EventData {
        progress: number
    }

    export interface UploadStatus extends ProgressData {
        /** Upload ID (the `customUploadId`, or the ID returned by `startUpload`) */
        id: string
        /** Upload progress, 0-100 */
        progress: number
        state: 'pending' | 'running' | 'cancelling'
        bytesSent: number
        totalBytes: number
    }

    export interface ErrorData extends EventData {
        /**
         * The message sent by the back end when the server answered with an error status (4xx/5xx),
         * otherwise the native error text.
         */
        error: string
        /** Message extracted from the response body, or `null` */
        serverMessage: string | null
        /** Present when the server answered with an error status */
        responseCode?: number
        responseBody?: string | null
        responseHeaders?: { [name: string]: string }
    }

    export interface CompletedData extends EventData {
        responseCode: number
        responseBody: string | null
        /** Header names are lower-cased */
        responseHeaders: { [name: string]: string }
        /** Message extracted from the response body, or `null` */
        serverMessage: string | null
    }
    export type FileInfo = {
        name: string
        exists: boolean
        size?: number
        extension?: string
        mimeType?: string
    }


    export type NotificationOptions = {
        /**
         * Enable or diasable notifications. Works only on Android version < 8.0 Oreo. On Android versions >= 8.0 Oreo is required by Google's policy to display a notification when a background service run  { enabled: true }
         */
        enabled: boolean
        /**
         * Autoclear notification on complete  { autoclear: true }
         */
        autoClear: boolean
        /**
         * Sets android notificaion channel  { notificationChannel: "My-Upload-Service" }
         */
        notificationChannel: string
        /**
         * Sets whether or not to enable the notification sound when the upload gets completed with success or error   { enableRingTone: true }
         */
        enableRingTone: boolean
        /**
         * Sets notification progress title  { onProgressTitle: "Uploading" }
         */
        onProgressTitle: string
        /**
         * Sets notification progress message  { onProgressMessage: "Uploading new video" }
         */
        onProgressMessage: string
        /**
         * Sets notification complete title  { onCompleteTitle: "Upload finished" }
         */
        onCompleteTitle: string
        /**
         * Sets notification complete message  { onCompleteMessage: "Your video has been uploaded" }
         */
        onCompleteMessage: string
        /**
         * Sets notification error title   { onErrorTitle: "Upload error" }
         */
        onErrorTitle: string
        /**
         * Sets notification error message   { onErrorMessage: "An error occured while uploading a video" }
         */
        onErrorMessage: string
        /**
         * Sets notification cancelled title   { onCancelledTitle: "Upload cancelled" }
         */
        onCancelledTitle: string
        /**
         * Sets notification cancelled message   { onCancelledMessage: "Video upload was cancelled" }
         */
        onCancelledMessage: string
    }

    export interface UploadOptions {
        url: string;
        path: string;
        type?: 'raw' | 'multipart';
        method?: 'POST' | 'GET' | 'PUT' | 'PATCH' | 'DELETE';
        customUploadId?: string;
        headers?: {
            [index: string]: string
        };
        // Android notification settings
        notification?: Partial<NotificationOptions>
        /**
         * AppGroup defined in XCode for extensions. Necessary when trying to upload things via this library
         * in the context of ShareExtension.
         */
        appGroup?: string;
        // Necessary only for multipart type upload
        field?: string
    }

    export interface MultipartUploadOptions extends UploadOptions {
        type: 'multipart'
        field: string
        parameters?: {
            [index: string]: string
        }
    }

    type uploadId = string

    export type UploadListenerEvent = 'progress' | 'error' | 'completed' | 'cancelled'


    export default class Upload {
        static startUpload(options: UploadOptions | MultipartUploadOptions): Promise<uploadId>
        static addListener(event: 'progress', uploadId: uploadId | null, callback: (data: ProgressData ) => void): EventSubscription
        static addListener(event: 'error', uploadId: uploadId | null, callback: (data: ErrorData) => void): EventSubscription
        static addListener(event: 'completed', uploadId: uploadId | null, callback: (data: CompletedData) => void): EventSubscription
        static addListener(event: 'cancelled', uploadId: uploadId | null, callback: (data: EventData) => void): EventSubscription
        static getFileInfo(path: string): Promise<FileInfo>
        static cancelUpload(uploadId: uploadId): Promise<boolean>
        /**
         * Sets the network timeout, in seconds (positive integer), for uploads started after this call.
         * iOS: request timeout of the upload requests. Android: connect, write and read timeouts.
         */
        static setNetworkTimeout(seconds: number): Promise<boolean>
        /** Extracts a human readable message from a back end response body, or `null`. */
        static extractServerMessage(responseBody: string | null | undefined): string | null
        /** Status of an active upload, or `null` if there is no active upload with this ID. */
        static getUploadById(uploadId: uploadId): Promise<UploadStatus | null>
        /** Statuses of all active uploads. */
        static getUploadsList(): Promise<UploadStatus[]>
    }

}
