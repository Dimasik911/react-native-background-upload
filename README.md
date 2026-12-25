# react-native-background-upload

React Native HTTP file uploader with Android and iOS background support. If you are uploading large files like videos, use this so your users can background your app during a long upload.

This is a fork of [Vydia/react-native-background-upload](https://github.com/Vydia/react-native-background-upload). The version on npm is the original package, not this fork.

## Requirements

- A React Native version that provides the `com.facebook.react:react-android` artifact (0.71 or newer)
- iOS 13.0+
- Android 7.0+ (`minSdkVersion` 24), Java 17

# Installation

## 1. Install package

Install from a git tag:

`npm install github:Dimasik911/react-native-background-upload#v9.1.0`

or

`yarn add github:Dimasik911/react-native-background-upload#v9.1.0`

## 2. Native setup

The library is autolinked.

### iOS

`cd ios && pod install && cd ..`

### Android

If you use ProGuard or R8, add this to `proguard-rules.pro`:

`-keep class net.gotev.uploadservice.** { *; }`

On Android 13+, request the `POST_NOTIFICATIONS` runtime permission in your app, otherwise the upload notification is not shown.

## Expo

The library contains native code, so it does not work in Expo Go. Use a [development build](https://docs.expo.dev/develop/development-builds/introduction/).

# Usage

```js
import Upload from 'react-native-background-upload'

const options = {
  url: 'https://myservice.com/path/to/post',
  path: 'file://path/to/file/on/device',
  method: 'POST',
  type: 'raw',
  maxRetries: 2, // set retry count (Android only). Default 2
  headers: {
    'content-type': 'application/octet-stream', // Customize content-type
    'my-custom-header': 's3headervalueorwhateveryouneed'
  },
  // Android only
  notification: {
    enabled: true
  }
}

Upload.startUpload(options).then((uploadId) => {
  console.log('Upload started')
  Upload.addListener('progress', uploadId, (data) => {
    console.log(`Progress: ${data.progress}%`)
  })
  Upload.addListener('error', uploadId, (data) => {
    console.log(`Error: ${data.error}`)
  })
  Upload.addListener('cancelled', uploadId, (data) => {
    console.log(`Cancelled!`)
  })
  Upload.addListener('completed', uploadId, (data) => {
    // data includes responseCode: number and responseBody: string | null
    console.log('Completed!')
  })
}).catch((err) => {
  console.log('Upload error!', err)
})
```

## Multipart Uploads

Just set the `type` option to `multipart` and set the `field` option.  Example:

```
const options = {
  url: 'https://myservice.com/path/to/post',
  path: 'file://path/to/file%20on%20device.png',
  method: 'POST',
  field: 'uploaded_media',
  type: 'multipart'
}
```

Note the `field` property is required for multipart uploads.

# API

## Top Level Functions

All top-level methods are available as named exports or methods on the default export.

### startUpload(options)

The primary method you will use, this starts the upload process.

Returns a promise with the string ID of the upload. Rejects if the options are invalid or the upload cannot be started. Failures during the transfer are reported by the `error` event.

`options` is an object with following values:

*Note: You must provide valid URIs. react-native-background-upload does not escape the values you provide.*

|Name|Type|Required|Default|Description|Example|
|---|---|---|---|---|---|
|`url`|string|Required||URL to upload to|`https://myservice.com/path/to/post`|
|`path`|string|Required||File path on device|`file://something/coming/from%20the%20device.png`|
|`type`|'raw' or 'multipart'|Optional|`raw`|Primary upload type.||
|`method`|string|Optional|`POST`|HTTP method||
|`customUploadId`|string|Optional||`startUpload` returns a Promise that includes the upload ID, which can be used for future status checks.  By default, the upload ID is automatically generated.  This parameter allows a custom ID to use instead of the default.||
|`headers`|object|Optional||HTTP headers|`{ 'Accept': 'application/json' }`|
|`field`|string|Required if `type: 'multipart'`||The form field name for the file.  Only used when `type: 'multipart`|`uploaded-file`|
|`parameters`|object|Optional||Additional form fields to include in the HTTP request. Only used when `type: 'multipart`||
|`notification`|Notification object (see below)|Optional||Android only.  |`{ enabled: true, onProgressTitle: "Uploading...", autoClear: true }`|
|`maxRetries`|number|Optional|`2`|Android only. Retry count.|`3`|
|`connectTimeout`, `writeTimeout`, `readTimeout`|number|Optional|`15`, `30`, `30`|Android only. Timeouts in seconds. Override `setNetworkTimeout`.|`60`|
|`followRedirects`, `followSslRedirects`, `retryOnConnectionFailure`|boolean|Optional|`true`|Android only. HTTP client settings.|`false`|

### Notification Object (Android Only)
|Name|Type|Required|Description|Example|
|---|---|---|---|---|
|`enabled`|boolean|Optional|Enable or disable notifications. Default `true`. Android 8.0+ requires a notification while the upload service runs, so leave it enabled.|`{ enabled: true }`|
|`autoClear`|boolean|Optional|Autoclear notification on complete|`{ autoClear: true }`|
|`notificationChannel`|string|Optional|Sets the Android notification channel|`{ notificationChannel: "My-Upload-Service" }`|
|`enableRingTone`|boolean|Optional|Sets whether or not to enable the notification sound when the upload gets completed with success or error|`{ enableRingTone: true }`|
|`onProgressTitle`|string|Optional|Sets notification progress title|`{ onProgressTitle: "Uploading" }`|
|`onProgressMessage`|string|Optional|Sets notification progress message|`{ onProgressMessage: "Uploading new video" }`|
|`onCompleteTitle`|string|Optional|Sets notification complete title|`{ onCompleteTitle: "Upload finished" }`|
|`onCompleteMessage`|string|Optional|Sets notification complete message|`{ onCompleteMessage: "Your video has been uploaded" }`|
|`onErrorTitle`|string|Optional|Sets notification error title|`{ onErrorTitle: "Upload error" }`|
|`onErrorMessage`|string|Optional|Sets notification error message|`{ onErrorMessage: "An error occured while uploading a video" }`|
|`onCancelledTitle`|string|Optional|Sets notification cancelled title|`{ onCancelledTitle: "Upload cancelled" }`|
|`onCancelledMessage`|string|Optional|Sets notification cancelled message|`{ onCancelledMessage: "Video upload was cancelled" }`|


### getFileInfo(path)

Returns some useful information about the file in question.  Useful if you want to set a MIME type header.

`path` is a string, such as `file://path.to.the.file.png`

Returns a Promise that resolves to an object containing:

|Name|Type|Required|Description|Example|
|---|---|---|---|---|
|`name`|string|Required|The file name within its directory.|`image2.png`|
|`exists`|boolean|Required|Is there a file matching this path?||
|`size`|number|If `exists`|File size, in bytes||
|`extension`|string|If `exists`|File extension|`mov`|
|`mimeType`|string|If `exists`|The MIME type for the file.|`video/mp4`|

### cancelUpload(uploadId)

Cancels an upload.

`uploadId` is the result of the Promise returned from `startUpload`

Returns a Promise that resolves to an boolean indicating whether the upload was cancelled.

### getUploadById(uploadId)

Returns a Promise that resolves to the status of an active upload, or `null` if there is no active upload with this ID:
`{ id, progress (0-100), state: 'pending' | 'running' | 'cancelling', bytesSent, totalBytes }`

### getUploadsList()

Returns a Promise that resolves to an array of the statuses (same shape as above) of all active uploads.

### setNetworkTimeout(seconds)

Sets the network timeout for uploads started after the call. `seconds` must be a positive integer, otherwise the Promise rejects.

* iOS: request timeout (time without data transferred), applied to every new upload request and to the background session.
* Android: connect, write and read timeouts of the HTTP client. The per-upload `connectTimeout`, `writeTimeout` and `readTimeout` options of `startUpload` take precedence.

### addListener(eventType, uploadId, listener)

Adds an event listener, possibly confined to a single upload.

`eventType` Event to listen for. Values: 'progress' | 'error' | 'completed' | 'cancelled'

`uploadId` The upload ID from `startUpload` to filter events for.  If null, this will include all uploads.

`listener` Function to call when the event occurs.

Returns an [EventSubscription](https://github.com/facebook/react-native/blob/master/Libraries/vendor/emitter/EmitterSubscription.js). To remove the listener, call `remove()` on the `EventSubscription`.

## Events

### progress

Event Data

|Name|Type|Required|Description|
|---|---|---|---|
|`id`|string|Required|The ID of the upload.|
|`progress`|0-100|Required|Percentage completed.|

### error

Event Data

|Name|Type|Required|Description|
|---|---|---|---|
|`id`|string|Required|The ID of the upload.|
|`error`|string|Required|The message sent by the back end when the server answered with an error status (4xx/5xx), otherwise the native error text.|
|`serverMessage`|string \| null|Required|Message extracted from the response body (JSON `message` / `error` / `detail` / `error_description` / `title` / `errors`, or plain text), `null` if there is none.|
|`responseCode`|number|Only for server responses|HTTP status code received.|
|`responseBody`|string \| null|Only for server responses|HTTP response body.|
|`responseHeaders`|object|Only for server responses|HTTP response headers, names in lower case.|

An HTTP status of 400 or more is reported as `error` on both platforms (not as `completed`).

### completed

Event Data

|Name|Type|Required|Description|
|---|---|---|---|
|`id`|string|Required|The ID of the upload.|
|`responseCode`|number|Required|HTTP status code received|
|`responseBody`|string \| null|Required|HTTP response body|
|`responseHeaders`|object|Required|HTTP response headers, names in lower case|
|`serverMessage`|string \| null|Required|Message extracted from the response body, `null` if there is none.|

### cancelled

Event Data

|Name|Type|Required|Description|
|---|---|---|---|
|`id`|string|Required|The ID of the upload.|

Fired on both platforms when an upload is cancelled with `cancelUpload`.

On iOS, `completed`, `error` and `cancelled` events that happen while JavaScript is not listening are kept and delivered later.

# Customizing Android Build Properties

The library uses your project's `compileSdkVersion`, `targetSdkVersion` and `minSdkVersion` when they are defined in the root `ext` block of `android/build.gradle`:

```gradle
buildscript {
    ext {
        minSdkVersion = 24
        compileSdkVersion = 36
        targetSdkVersion = 36
    }
}
```

The defaults are 24, 36 and 36. Android Gradle Plugin 9 is supported, both with built-in Kotlin and with `android.builtInKotlin=false`.

# FAQs

Is there an example/sandbox app to test out this package?

> Yes, there is a simple react native app that comes with an [express](https://github.com/expressjs/express) server where you can see react-native-background-upload in action and try things out in an isolated local environment.

[RNBackgroundExample](./example/RNBackgroundExample) (it targets React Native 0.70, older than this version requires)

Does it support iOS camera roll assets?

> `assets-library://` URIs are supported. `ph://` URIs are not; convert them to a `file://` path first.

Does it support multiple file uploads?

> Yes and No.  It supports multiple concurrent uploads, but only a single upload per request.  That should be fine for 90%+ of cases.

# Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

# Upgrading to 9.x

On iOS, an HTTP status of 400 or more now fires `error` instead of `completed`. If you check `responseCode` in your `completed` listener to detect failures, move that handling to the `error` listener.

## Gratitude

Thanks to:
- [android-upload-service](https://github.com/gotev/android-upload-service)  It made Android dead simple to support.

- [MIME type from path on iOS](http://stackoverflow.com/questions/2439020/wheres-the-iphone-mime-type-database)  Thanks for the answer!
