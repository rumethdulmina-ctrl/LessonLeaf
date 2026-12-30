// Device Activity Monitor extension target only.
import DeviceActivity
import ManagedSettings

final class FocusMonitor: DeviceActivityMonitor {
    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        if activity == DeviceActivityName("lessonleaf.focus") {
            ManagedSettingsStore(named: .init("lessonleaf.focus")).clearAllSettings()
        }
    }
}
