import { rethrowAsDOMException } from "./Error";

// Channels map one-to-one to the available WebKit JsMessageHandlers
declare namespace window.webkit.messageHandlers {
    const bluetooth: Channel<BluetoothMessage>;
    const logging: Channel<LogMessage>;
}

interface Channel<Message> {
    postMessage<Reply>(message: Message): Promise<Reply>;
}

declare var browser: any;
declare var chrome: any;
declare var safari: any;

function getRuntime() {
    if (typeof browser !== 'undefined') return { type: 'web', runtime: browser.runtime };
    if (typeof chrome !== 'undefined') return { type: 'web', runtime: chrome.runtime };
    if (typeof safari !== 'undefined' && safari.extension) return { type: 'app', runtime: safari.extension };
    return null;
}

const runtimeEnv = getRuntime();

// Pending Requests for App Extension Bridge
const pendingRequests = new Map<string, { resolve: (value: any) => void, reject: (reason: any) => void }>();

if (runtimeEnv && runtimeEnv.type === 'app') {
    // Listen for responses
    safari.self.addEventListener("message", (event: any) => {
        if (event.name === "topaz-response") {
            const { requestId, body, error } = event.message;
            const handler = pendingRequests.get(requestId);
            if (handler) {
                if (error) {
                    handler.reject(error);
                } else {
                    handler.resolve(body);
                }
                pendingRequests.delete(requestId);
            }
        }
    });
}

function generateUUID() { // Public Domain/MIT
    var d = new Date().getTime();
    if (typeof performance !== 'undefined' && typeof performance.now === 'function'){
        d += performance.now(); //use high-precision timer if available
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = (d + Math.random() * 16) % 16 | 0;
        d = Math.floor(d / 16);
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

// Bluetooth Channel

type BluetoothMessage = {
  action: string;
  data?: any;
}

export const bluetoothRequest = function <Request, Response>(
  action: string,
  data?: Request,
): Promise<Response> {
    if (runtimeEnv) {
        if (runtimeEnv.type === 'web') {
             // Web Extension
             return runtimeEnv.runtime.sendNativeMessage("application.id", {
                 handlerName: "bluetooth",
                 body: { action: action, data: data }
             }).then((response: any) => {
                 if (response && response.error) throw response.error;
                 return response;
             }).catch(rethrowAsDOMException);
        } else if (runtimeEnv.type === 'app') {
             // Safari App Extension
             return new Promise<Response>((resolve, reject) => {
                 const requestId = generateUUID();
                 pendingRequests.set(requestId, { resolve, reject });
                 safari.extension.dispatchMessage("bluetooth", {
                     requestId: requestId,
                     body: { action: action, data: data }
                 });
             }).catch(rethrowAsDOMException);
        }
    }

    // Fallback to WKWebView
    return window.webkit.messageHandlers.bluetooth.postMessage<Response>({
        action: action,
        data: data
    }).catch(rethrowAsDOMException);
}


// Logging Channel

export type LogMessage = {
    level?: string;
    msg: string;
    console?: boolean;
    sensitive?: boolean;
    data?: any;
}

export const appLog = function (msg: LogMessage): Promise<void> {
    if (runtimeEnv) {
        if (runtimeEnv.type === 'web') {
            return runtimeEnv.runtime.sendNativeMessage("application.id", {
                 handlerName: "logging",
                 body: msg
            }).catch(() => {});
        } else if (runtimeEnv.type === 'app') {
            safari.extension.dispatchMessage("logging", { body: msg });
            return Promise.resolve();
        }
    }

    return window.webkit.messageHandlers.logging.postMessage<void>(msg).catch(rethrowAsDOMException);
}
