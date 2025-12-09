import { Bluetooth } from "./Bluetooth";
import { processEvent, TargetedEvent } from "./EventSink";
import { appLog, bluetoothRequest } from "./WebKit";
import { DevicePickerUI, Device } from "./DevicePicker";

declare var browser: any;
declare var chrome: any;
declare var safari: any;

function getRuntime() {
    if (typeof browser !== 'undefined') return { type: 'web', runtime: browser.runtime };
    if (typeof chrome !== 'undefined') return { type: 'web', runtime: chrome.runtime };
    if (typeof safari !== 'undefined' && safari.extension) return { type: 'app', runtime: safari.extension };
    return null;
}

export class Topaz {
    bluetooth: Bluetooth;
    devicePicker: DevicePickerUI | null = null;

    constructor() {
        this.bluetooth = new Bluetooth();
        this.setupExtensionListener();
    }

    sendEvent = (event: TargetedEvent) => {
        processEvent(event);
    }

    private setupExtensionListener() {
        const runtimeEnv = getRuntime();
        if (!runtimeEnv) return;

        const handleMessage = (message: any) => {
             if (message.type === 'topaz-event') {
                this.sendEvent(message.event);
            } else if (message.type === 'show-device-picker') {
                this.showDevicePicker();
            } else if (message.type === 'device-found') {
                if (this.devicePicker) {
                    this.devicePicker.addOrUpdateDevice(message.device);
                }
            }
        };

        if (runtimeEnv.type === 'web') {
            if (runtimeEnv.runtime.onMessage) {
                runtimeEnv.runtime.onMessage.addListener((message: any) => handleMessage(message));
            }
        } else if (runtimeEnv.type === 'app') {
            safari.self.addEventListener("message", (event: any) => {
                // event.name is the message name
                // event.message is the body
                if (event.name === "topaz-event") {
                    handleMessage(event.message);
                } else if (event.name === "show-device-picker") {
                    handleMessage(event.message);
                } else if (event.name === "device-found") {
                    handleMessage(event.message);
                }
            });
        }
    }

    private showDevicePicker() {
        if (!this.devicePicker) {
            this.devicePicker = new DevicePickerUI(
                (deviceId) => {
                    bluetoothRequest("selectDevice", { deviceId: deviceId }).catch(() => {});
                },
                () => {
                    bluetoothRequest("cancelSelection", {}).catch(() => {});
                }
            );
        }
        this.devicePicker.show();
    }
}
