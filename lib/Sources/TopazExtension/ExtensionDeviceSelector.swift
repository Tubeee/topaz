import Bluetooth
import DevicePicker
import Foundation
import SafariServices

/**
 Device Selector that bridges to the Browser Content Script UI.
 */
public actor ExtensionDeviceSelector: InteractiveDeviceSelector {
    private var page: SFSafariPage?
    private var pendingSelection: CheckedContinuation<Peripheral, DeviceSelectionError>?

    // Internal cache
    private var discoveredPeripherals: [UUID: Peripheral] = [:]

    public init() {}

    public func setPage(_ page: SFSafariPage) {
        self.page = page
    }

    public func awaitSelection() async -> Result<Peripheral, DeviceSelectionError> {
        guard let page = page else {
            return .failure(.cancelled)
        }

        // Signal JS to show UI
        page.dispatchMessageToScript(withName: "show-device-picker", userInfo: [
            "type": "show-device-picker"
        ])

        return await withCheckedContinuation { continuation in
            if pendingSelection != nil {
                pendingSelection?.resume(returning: .failure(.cancelled))
            }
            pendingSelection = continuation
        }
    }

    public func makeSelection(_ identifier: UUID) async {
         // Programmatic selection support if needed
         if let peripheral = discoveredPeripherals[identifier] {
             pendingSelection?.resume(returning: .success(peripheral))
             pendingSelection = nil
         }
    }

    public func showAdvertisement(peripheral: Peripheral, advertisement: Advertisement) async {
        // Send to JS
        guard let page = page else { return }

        let deviceData: [String: Any] = [
            "id": peripheral.id.uuidString,
            "name": advertisement.localName ?? "Unknown"
        ]

        page.dispatchMessageToScript(withName: "device-found", userInfo: [
            "type": "device-found",
            "device": deviceData
        ])
    }

    public func cancel() async {
        pendingSelection?.resume(returning: .failure(.cancelled))
        pendingSelection = nil
    }

    // Called by ExtensionHandler when JS sends a selection message
    public func handleSelection(deviceId: String) {
        guard let uuid = UUID(uuidString: deviceId),
              let peripheral = discoveredPeripherals[uuid] else { return }

        pendingSelection?.resume(returning: .success(peripheral))
        pendingSelection = nil
    }

    public func cache(peripheral: Peripheral) {
        discoveredPeripherals[peripheral.id] = peripheral
    }
}

// Extend to fix the caching issue
extension ExtensionDeviceSelector {
    public func showAdvertisementWithCache(peripheral: Peripheral, advertisement: Advertisement) async {
        cache(peripheral: peripheral)
        await showAdvertisement(peripheral: peripheral, advertisement: advertisement)
    }
}
