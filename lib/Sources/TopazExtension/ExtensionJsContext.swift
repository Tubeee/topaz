import Foundation
import JsMessage
import SafariServices

/**
 Adapts SFSafariPage/Extension Context to JsContext.
 Sends events back to the webpage via dispatchMessageToScript.
 */
public struct ExtensionJsContext: Sendable {
    public let id: JsContextIdentifier
    private let page: SFSafariPage

    public init(page: SFSafariPage) {
        self.id = JsContextIdentifier()
        self.page = page
    }

    public func toJsContext() -> JsContext {
        JsContext(id: id) { [page] event in
            // Serialize event to JSON
            // We follow the structure expected by Topaz.ts setupExtensionListener
            // message.type = 'topaz-event'
            // message.event = event

            // Note: event is JsEvent. content is encodable.
            let message: [String: Any] = [
                "type": "topaz-event",
                "event": event.content // This assumes content is serializable to Dictionary/Any
            ]

            // We need to handle Codable -> Dictionary conversion since SFSafariPage expects [String: Any] or similar.
            // But JsEvent.content is `any JsMessageEncodable`.
            // Let's assume we can encode it.

            do {
                // Bridge via JSON data to ensure compatibility
                // But SFSafariPage takes [String: Any] usually.
                // Wait, SFSafariPage.dispatchMessageToScript(withName:userInfo:)
                // userInfo must be Property List objects? Or JSON compatible?
                // Documentation: "The dictionary must contain only property list types."
                // So we need to convert our Encodable event to a Dictionary.

                let dict = try event.toDictionary()
                page.dispatchMessageToScript(withName: "topaz-event", userInfo: [
                    "type": "topaz-event",
                    "event": dict
                ])
                return .success(())
            } catch {
                return .failure(error)
            }
        }
    }
}

extension JsEvent {
    func toDictionary() throws -> [String: Any] {
        // Encodable -> JSON Data -> Dictionary
        // This is inefficient but safe.
        // But JsEvent struct itself isn't Encodable, it holds `content`.
        // `content` is JsMessageEncodable (Encodable).

        // We need a wrapper to encode `content`.
        let data = try JSONEncoder().encode(AnyEncodable(content))
        let json = try JSONSerialization.jsonObject(with: data)
        return json as? [String: Any] ?? [:]
    }
}

struct AnyEncodable: Encodable {
    let value: Encodable
    func encode(to encoder: Encoder) throws {
        try value.encode(to: encoder)
    }

    init(_ value: Encodable) {
        self.value = value
    }
}
