import SafariServices
import BluetoothEngine
import BluetoothNative
import BluetoothClient
import Bluetooth
import EventBus

/**
 *  Example implementation of SFSafariExtensionHandler.
 *  Copy this to your Extension Target or inherit from it.
 */
open class TopazSafariExtensionHandler: SFSafariExtensionHandler {

    // We need to maintain state per page/context
    // Using a simple map for now.
    // In reality, SFSafariPage instances are distinct.
    // We need to associate the handler with the page.

    private static var handlers: [Int: ExtensionHandler] = [:]

    // Global Bluetooth Stack
    // We should probably share the stack or create one per page?
    // Web Bluetooth usually implies one adapter.
    // Sharing the client is best.

    private static let eventBus = EventBus()
    private static let state = BluetoothState()
    private static let client: BluetoothClient = {
        let client = BluetoothClient(state: state, eventBus: eventBus)
        return client
    }()

    // Note: This is a simplistic singleton approach.
    // In a real extension, you might want to manage lifecycle more carefully.

    open override func messageReceived(withName messageName: String, from page: SFSafariPage, userInfo: [String : Any]?) {
        Task {
            let handler = await getHandler(for: page)
            await handler.handleMessage(name: messageName, userInfo: userInfo)
        }
    }

    private func getHandler(for page: SFSafariPage) async -> ExtensionHandler {
        let hash = page.hash
        if let handler = TopazSafariExtensionHandler.handlers[hash] {
            return handler
        }

        // Create new
        let handler = ExtensionHandler(
            page: page,
            eventBus: TopazSafariExtensionHandler.eventBus,
            state: TopazSafariExtensionHandler.state,
            client: TopazSafariExtensionHandler.client
        )
        TopazSafariExtensionHandler.handlers[hash] = handler
        return handler
    }
}
