// Compiled into the generated app target. No URLSession, external API or logging.
import Foundation
import UIKit
import Capacitor
import SwiftUI
import Translation

class TBReaderViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(ReaderTranslationPlugin())
    }
}

@objc(ReaderTranslationPlugin)
public class ReaderTranslationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ReaderTranslationPlugin"
    public let jsName = "ReaderTranslation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "translate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise)
    ]

    @MainActor private var activeID: UUID?
    @MainActor private var activeCall: CAPPluginCall?
    @MainActor private var activeHost: UIViewController?
    @MainActor private var activeTask: Task<Void, Never>?

    @objc public func translate(_ call: CAPPluginCall) {
        guard let texts = call.getArray("texts", String.self),
              !texts.isEmpty, texts.count <= 12,
              texts.allSatisfy({ !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && $0.utf8.count <= 4800 }) else {
            call.reject("Invalid translation request")
            return
        }
        Task { @MainActor [weak self] in
            guard let self else { call.reject("Translation unavailable"); return }
            guard #available(iOS 18.0, *) else { call.reject("Translation requires iOS 18 or later"); return }
            guard self.activeID == nil else { call.reject("Translation busy"); return }
            self.start(texts, call: call)
        }
    }

    @objc public func cancel(_ call: CAPPluginCall) {
        Task { @MainActor [weak self] in
            if let self, let id = self.activeID {
                self.finish(id, result: .failure(ReaderTranslationError.cancelled))
            }
            call.resolve()
        }
    }

    @available(iOS 18.0, *)
    @MainActor private func start(_ texts: [String], call: CAPPluginCall) {
        let id = UUID()
        activeID = id
        activeCall = call
        let source = Locale.Language(identifier: "tr")
        let target = Locale.Language(identifier: "en")
        activeTask = Task { @MainActor [weak self] in
            guard let self else { return }
            let status = await LanguageAvailability().status(from: source, to: target)
            guard self.activeID == id, !Task.isCancelled else { return }
            guard status != .unsupported else {
                self.finish(id, result: .failure(ReaderTranslationError.unavailable))
                return
            }
            // iOS 26+ can translate without presenting any view once the
            // languages are installed. Older supported versions use the SwiftUI task.
            if #available(iOS 26.0, *), status == .installed {
                do {
                    let session = TranslationSession(installedSource: source, target: target)
                    let translated = try await translatedReaderTexts(texts, session: session)
                    self.finish(id, result: .success(translated))
                } catch {
                    self.finish(id, result: .failure(error))
                }
                return
            }

            guard let controller = self.bridge?.viewController, controller.viewIfLoaded?.window != nil else {
                self.finish(id, result: .failure(ReaderTranslationError.unavailable))
                return
            }
            let needsDownload = status != .installed
            let host = UIHostingController(rootView: ReaderTranslationTaskView(
                texts: texts, source: source, target: target, needsDownload: needsDownload,
                complete: { [weak self] result in self?.finish(id, result: result) }
            ))
            self.activeHost = host
            if needsDownload {
                // Apple's translation task may display its own download prompt.
                // Give it a real presentation surface; the user can decline/cancel.
                guard controller.presentedViewController == nil else {
                    self.finish(id, result: .failure(ReaderTranslationError.unavailable))
                    return
                }
                host.modalPresentationStyle = .formSheet
                host.isModalInPresentation = true
                controller.present(host, animated: true)
            } else {
                controller.addChild(host)
                host.view.backgroundColor = .clear
                host.view.isUserInteractionEnabled = false
                host.view.frame = CGRect(x: 0, y: 0, width: 2, height: 2)
                controller.view.addSubview(host.view)
                host.didMove(toParent: controller)
            }
        }
    }

    @MainActor private func finish(_ id: UUID, result: Result<[String], Error>) {
        guard activeID == id else { return }
        let call = activeCall
        let host = activeHost
        activeID = nil
        activeCall = nil
        activeHost = nil
        activeTask?.cancel()
        activeTask = nil
        if let host {
            if host.parent != nil {
                host.willMove(toParent: nil)
                host.view.removeFromSuperview()
                host.removeFromParent()
            } else if host.presentingViewController != nil {
                host.dismiss(animated: true)
            }
        }
        switch result {
        case .success(let value): call?.resolve(["translations": value])
        case .failure: call?.reject("On-device translation unavailable")
        }
    }
}

private enum ReaderTranslationError: Error {
    case unavailable, cancelled, incomplete
}

@available(iOS 18.0, *)
private func translatedReaderTexts(_ texts: [String], session: TranslationSession) async throws -> [String] {
    let batch = texts.enumerated().map { TranslationSession.Request(sourceText: $0.element, clientIdentifier: String($0.offset)) }
    let response = try await session.translations(from: batch)
    guard response.count == texts.count else { throw ReaderTranslationError.incomplete }
    return response.map(\.targetText)
}

@available(iOS 18.0, *)
private struct ReaderTranslationTaskView: View {
    let texts: [String]
    let source: Locale.Language
    let target: Locale.Language
    let needsDownload: Bool
    let complete: @MainActor (Result<[String], Error>) -> Void

    var body: some View {
        Group {
            if needsDownload {
                VStack(spacing: 16) {
                    ProgressView()
                    Text("Preparing on-device translation").font(.headline)
                    Text("Apple may ask to download Turkish and English. Your reader content is not sent to a translation service.")
                        .multilineTextAlignment(.center)
                    Button("Cancel") { complete(.failure(ReaderTranslationError.cancelled)) }
                }
                .padding(24)
            } else {
                Color.clear.frame(width: 2, height: 2).accessibilityHidden(true)
            }
        }
        .translationTask(source: source, target: target) { session in
            do {
                let value = try await translatedReaderTexts(texts, session: session)
                await complete(.success(value))
            } catch {
                await complete(.failure(error))
            }
        }
    }
}
