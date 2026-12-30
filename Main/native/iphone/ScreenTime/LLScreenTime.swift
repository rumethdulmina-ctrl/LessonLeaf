// App target, iOS 16+. Requires a provisioned Device Activity Monitor.
import UIKit
import SwiftUI
import FamilyControls
import ManagedSettings
import DeviceActivity

private struct SelectionSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State var choice: FamilyActivitySelection
    let apply: (FamilyActivitySelection) -> Void

    var body: some View {
        NavigationStack {
            VStack {
                Text("Choose individual apps for focus rounds until you reload LessonLeaf. Categories and websites are ignored. Leave LessonLeaf available.")
                    .font(.footnote).padding(.horizontal)
                FamilyActivityPicker(selection: $choice)
            }
            .navigationTitle("Block during focus")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Enable") { apply(choice) }
                        .disabled(choice.applicationTokens.isEmpty || choice.applicationTokens.count > 50)
                }
            }
        }
    }
}

@MainActor @objc(LLScreenTime)
final class LLScreenTime: NSObject {
    private static var choice = FamilyActivitySelection()
    private static let store = ManagedSettingsStore(named: .init("lessonleaf.focus"))
    private static let center = DeviceActivityCenter()
    private static let interval = DeviceActivityName("lessonleaf.focus")
    private static var until: Date?
    private static var timer: Timer?
    private static var generation = UUID()
    private static weak var picker: UIViewController?

    private static func clearBlock() {
        timer?.invalidate()
        timer = nil
        store.clearAllSettings()
        center.stopMonitoring([interval])
    }

    @objc static func reset() {
        generation = UUID()
        picker?.dismiss(animated: false)
        picker = nil
        choice = FamilyActivitySelection()
        until = nil
        clearBlock()
    }

    @objc static func reconcile() {
        guard AuthorizationCenter.shared.authorizationStatus == .approved else {
            reset()
            return
        }
        if let end = until, end <= Date() {
            until = nil
            clearBlock()
        }
    }

    private static func explain(_ message: String, on root: UIViewController) {
        guard root.presentedViewController == nil else { return }
        let notice = UIAlertController(title: "Screen Time", message: message, preferredStyle: .alert)
        notice.addAction(UIAlertAction(title: "OK", style: .default))
        root.present(notice, animated: true)
    }

    private static func activate(on root: UIViewController) {
        clearBlock()
        guard let end = until, !choice.applicationTokens.isEmpty else { return }
        guard AuthorizationCenter.shared.authorizationStatus == .approved else {
            reset()
            explain("Screen Time access is off. The study clock will keep running.", on: root)
            return
        }
        let now = Date()
        guard end.timeIntervalSince(now) >= 16 * 60 else {
            explain("No apps blocked. Start a longer round with at least 16 minutes remaining.", on: root)
            return
        }
        let fields: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
        let schedule = DeviceActivitySchedule(
            intervalStart: Calendar.current.dateComponents(fields, from: now.addingTimeInterval(2)),
            intervalEnd: Calendar.current.dateComponents(fields, from: end),
            repeats: false)
        do {
            // Never apply a shield unless iOS accepted an independent end callback.
            try center.startMonitoring(interval, during: schedule)
            store.shield.applications = choice.applicationTokens
            timer = Timer.scheduledTimer(withTimeInterval: end.timeIntervalSinceNow, repeats: false) { _ in
                Task { @MainActor in
                    if until == end { until = nil; clearBlock() }
                }
            }
        } catch {
            clearBlock()
            explain("iOS couldn’t schedule the end of this block. Your apps are available.", on: root)
        }
    }

    @objc(handle:presenter:)
    static func handle(_ command: String, presenter root: UIViewController) {
        if command == "forget" { reset(); return }
        if command == "pause" { until = nil; clearBlock(); return }
        if command.hasPrefix("start:"), let ms = Double(command.dropFirst(6)), ms.isFinite {
            let end = Date(timeIntervalSince1970: ms / 1000)
            let remaining = end.timeIntervalSinceNow
            guard remaining > 0, remaining <= 14400 else { return }
            until = end
            activate(on: root)
            return
        }
        guard command == "choose", root.presentedViewController == nil else { return }
        let ticket = generation
        Task { @MainActor in
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
                guard ticket == generation, root.presentedViewController == nil else { return }
                let sheet = SelectionSheet(choice: choice) { result in
                    guard ticket == generation else { return }
                    choice = result
                    picker?.dismiss(animated: true) {
                        if ticket == generation { activate(on: root) }
                    }
                }
                let controller = UIHostingController(rootView: sheet)
                picker = controller
                root.present(controller, animated: true)
            } catch {
                if ticket == generation {
                    explain("Screen Time was not enabled. You can keep using Focus without blocking apps.", on: root)
                }
            }
        }
    }
}
