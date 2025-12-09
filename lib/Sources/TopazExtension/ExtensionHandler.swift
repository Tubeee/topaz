import Bluetooth
import BluetoothEngine
import BluetoothMessage
import DevicePicker
import Foundation
import JsMessage
import SafariServices
import os.log

/**
 Core logic for the Safari Extension Handler (App Extension).
 */
public actor ExtensionHandler {
    private let engine: BluetoothEngine
    private let deviceSelector: ExtensionDeviceSelector
    private let context: ExtensionJsContext
    private var isInitialized = false
    private let page: SFSafariPage

    public init(page: SFSafariPage, eventBus: EventBus, state: BluetoothState, client: BluetoothClient) {
        self.page = page
        self.deviceSelector = ExtensionDeviceSelector()
        Task { await self.deviceSelector.setPage(page) }

        let cachingSelector = CachingDeviceSelector(inner: self.deviceSelector)

        self.engine = BluetoothEngine(
            eventBus: eventBus,
            state: state,
            client: client,
            deviceSelector: cachingSelector,
            enableDebugLogging: true
        )
        self.context = ExtensionJsContext(page: page)
    }

    public func handleMessage(name: String, userInfo: [String: Any]?) async {
        if !isInitialized {
            await engine.didAttach(to: context.toJsContext())
            isInitialized = true
        }

        if name == "bluetooth" {
            guard let dict = userInfo,
                  let requestId = dict["requestId"] as? String,
                  let body = dict["body"] as? [String: Any]
            else { return }

            let request = JsMessageRequest(handlerName: "bluetooth", body: body)
            let response = await engine.process(request: request, in: context.toJsContext())

            // Send response back
            var responseDict: [String: Any] = ["requestId": requestId]

            switch response {
            case .body(let value):
                responseDict["body"] = value.dictionary
            case .error(let error):
                responseDict["error"] = error.jsRepresentation
            }

            page.dispatchMessageToScript(withName: "topaz-response", userInfo: responseDict)

        } else if name == "logging" {
            // Logging (Fire and forget)
            // msg is in userInfo['body']
        }

        // Handle UI events via "bluetooth" channel if sent that way,
        // OR via separate message names if I chose that.
        // In Topaz.ts: bluetoothRequest("selectDevice") calls "bluetooth" channel.
        // So it comes into the block above.
        // BUT `BluetoothEngine` will fail to process "selectDevice" action as it's not a BLE action.

        // We need to intercept "selectDevice" inside the bluetooth block?
        // Or change Topaz.ts to send a different message name for UI interactions?

        // Let's intercept in the bluetooth block before calling engine.
        // Or engine returns error, but we want to handle it.

        // Actually, in `WebKit.ts`, `bluetoothRequest` sends messageName "bluetooth".
        // In `Topaz.ts`, I call `bluetoothRequest("selectDevice", ...)`

        // So let's peek at the body.
        if name == "bluetooth", let dict = userInfo, let body = dict["body"] as? [String: Any] {
            if let action = body["action"] as? String {
                if action == "selectDevice" {
                     if let data = body["data"] as? [String: Any], let deviceId = data["deviceId"] as? String {
                         await deviceSelector.handleSelection(deviceId: deviceId)
                     }
                    // Ack?
                    return
                } else if action == "cancelSelection" {
                    await deviceSelector.cancel()
                    return
                }
            }
        }
    }
}

// Wrapper to intercept advertisements
actor CachingDeviceSelector: InteractiveDeviceSelector {
    let inner: ExtensionDeviceSelector

    init(inner: ExtensionDeviceSelector) {
        self.inner = inner
    }

    func awaitSelection() async -> Result<Peripheral, DeviceSelectionError> {
        return await inner.awaitSelection()
    }

    func makeSelection(_ identifier: UUID) async {
        await inner.makeSelection(identifier)
    }

    func showAdvertisement(peripheral: Peripheral, advertisement: Advertisement) async {
        await inner.showAdvertisementWithCache(peripheral: peripheral, advertisement: advertisement)
    }

    func cancel() async {
        await inner.cancel()
    }
}
