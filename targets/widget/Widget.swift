import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Shared data (written by the app: src/engine/widget.ts → WidgetSnapshot)

let appGroup = "group.com.iracloud.skr"
let snapshotKey = "snapshot"
/// Checkmarks made in the widget; the app applies them on next launch (src/services/widget.ts → takeWidgetMarks).
let marksKey = "widgetMarks"

struct StickyNote: Codable, Identifiable {
  let id: String
  let title: String
  let note: String
  let emoji: String
  let paper: String
  let accent: String
  let deadline: String?
  let next: String?
  let done: Int
  let total: Int
}

struct DayItem: Codable, Hashable, Identifiable {
  let id: String
  let title: String
  let note: String
  let time: String?
  let times: String
  let emoji: String
  let color: String
  var done: Bool
  let priority: String  // high | normal | low
  let kind: String  // task | alarm | call | message
  let phone: String?
  let message: String
  let moved: Bool
  let goal: String?
}

struct DayList: Codable {
  let date: String
  var items: [DayItem]
}

struct Mark: Codable {
  let id: String
  let day: String
  let done: Bool
}

struct Snapshot: Codable {
  let updatedAt: String
  let stickies: [StickyNote]
  var days: [DayList]

  static let empty = Snapshot(updatedAt: "", stickies: [], days: [])

  static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

  static func load() -> Snapshot {
    guard
      let raw = defaults?.string(forKey: snapshotKey),
      let data = raw.data(using: .utf8),
      let snap = try? JSONDecoder().decode(Snapshot.self, from: data)
    else { return .empty }
    return snap
  }

  func save() {
    guard let data = try? JSONEncoder().encode(self), let raw = String(data: data, encoding: .utf8) else { return }
    Snapshot.defaults?.set(raw, forKey: snapshotKey)
  }

  /// Flips a checkbox right in the widget and queues the change for the app.
  static func toggle(id: String, day: String) {
    var snap = load()
    guard let d = snap.days.firstIndex(where: { $0.date == day }),
      let i = snap.days[d].items.firstIndex(where: { $0.id == id })
    else { return }
    snap.days[d].items[i].done.toggle()
    let now = snap.days[d].items[i].done
    // a one-off task is the same task on every day: keep the other days in step
    for dd in snap.days.indices {
      for ii in snap.days[dd].items.indices where snap.days[dd].items[ii].id == id && dd != d && snap.days[dd].items[ii].moved {
        snap.days[dd].items[ii].done = now
      }
    }
    snap.save()

    var marks: [Mark] = []
    if let raw = defaults?.string(forKey: marksKey), let data = raw.data(using: .utf8) {
      marks = (try? JSONDecoder().decode([Mark].self, from: data)) ?? []
    }
    marks.removeAll { $0.id == id && $0.day == day }
    marks.append(Mark(id: id, day: day, done: now))
    if let data = try? JSONEncoder().encode(marks), let raw = String(data: data, encoding: .utf8) {
      defaults?.set(raw, forKey: marksKey)
    }
  }

  static func iso(_ d: Date) -> String {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: d)
  }

  func items(on date: Date) -> [DayItem] {
    days.first(where: { $0.date == Snapshot.iso(date) })?.items ?? []
  }

  static let preview: Snapshot = {
    let today = Snapshot.iso(Date())
    func item(_ id: String, _ t: String, _ note: String, _ time: String?, _ e: String, _ p: String, _ k: String = "task", done: Bool = false, moved: Bool = false, phone: String? = nil) -> DayItem {
      DayItem(id: id, title: t, note: note, time: time, times: time ?? "", emoji: e, color: "#D9776B", done: done, priority: p, kind: k, phone: phone, message: "", moved: moved, goal: nil)
    }
    return Snapshot(
      updatedAt: "",
      stickies: [
        StickyNote(id: "1", title: "Запустить Инстаграм", note: "Каждый день по маленькому шагу", emoji: "📸", paper: "#FFF3A3", accent: "#E1306C", deadline: nil, next: "Снять 3 рилса", done: 2, total: 5),
        StickyNote(id: "2", title: "Проект дома", note: "", emoji: "🏡", paper: "#FFD6E0", accent: "#8D6E63", deadline: nil, next: "Встреча с архитектором", done: 1, total: 4),
      ],
      days: [
        DayList(date: today, items: [
          item("a", "Таблетки", "Селен + йод после завтрака", "09:00", "💚", "high", "alarm"),
          item("b", "Маме", "", "18:00", "🤍", "high", "call", phone: "+49"),
          item("c", "Снять 3 рилса", "Тема: утренний уход", "11:00", "📸", "normal", moved: true),
          item("d", "Купить флостерон", "", nil, "💚", "low"),
          item("e", "Йога", "", "07:00", "🌿", "normal", done: true),
        ])
      ]
    )
  }()
}

func daysLeft(_ deadline: String?, from date: Date) -> String? {
  guard let deadline else { return nil }
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_US_POSIX")
  f.timeZone = .current
  f.dateFormat = "yyyy-MM-dd"
  guard let end = f.date(from: deadline) else { return nil }
  let cal = Calendar.current
  let n = cal.dateComponents([.day], from: cal.startOfDay(for: date), to: cal.startOfDay(for: end)).day ?? 0
  if n == 0 { return "срок сегодня" }
  return n > 0 ? "ещё \(n) дн." : "просрочено \(-n) дн."
}

extension Color {
  init(hex: String) {
    let s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    var v: UInt64 = 0
    Scanner(string: s).scanHexInt64(&v)
    self.init(
      red: Double((v >> 16) & 0xFF) / 255,
      green: Double((v >> 8) & 0xFF) / 255,
      blue: Double(v & 0xFF) / 255
    )
  }
}

let ink = Color(hex: "#2B2620")
let muted = Color(hex: "#6B6257")
let accent = Color(hex: "#D9776B")
let hot = Color(hex: "#C0563F")
let paper = Color(hex: "#FBF7F0")

// MARK: - Checkbox intent (iOS 17 interactive widgets)

struct ToggleTaskIntent: AppIntent {
  static var title: LocalizedStringResource = "Отметить дело"
  static var isDiscoverable: Bool = false

  @Parameter(title: "Дело") var taskId: String
  @Parameter(title: "День") var day: String

  init() {}
  init(taskId: String, day: String) {
    self.taskId = taskId
    self.day = day
  }

  func perform() async throws -> some IntentResult {
    Snapshot.toggle(id: taskId, day: day)
    return .result()
  }
}

// MARK: - Timeline: one entry now and one per midnight, so the day turns over without opening the app

struct Entry: TimelineEntry {
  let date: Date
  let snap: Snapshot
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), snap: .preview) }

  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    let snap = Snapshot.load()
    completion(Entry(date: Date(), snap: context.isPreview && snap.days.isEmpty ? .preview : snap))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let snap = Snapshot.load()
    let cal = Calendar.current
    var entries = [Entry(date: Date(), snap: snap)]
    var day = cal.startOfDay(for: Date())
    for _ in 0..<6 {
      day = cal.date(byAdding: .day, value: 1, to: day)!
      entries.append(Entry(date: day, snap: snap))
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

// MARK: - "Мой день": the big list widget, like Reminders

enum DayRow: Hashable {
  case header(String, Int, Bool)  // title, count, hot
  case item(DayItem)
  case doneLine([String])
  case more(Int)
}

/// Lays out the day as sections and fits it into `budget` lines: important, regular, secondary, then done folded into one line.
func rows(for items: [DayItem], budget: Int, headers: Bool) -> [DayRow] {
  let open = items.filter { !$0.done }
  let done = items.filter { $0.done }
  let groups: [(String, String, Bool)] = [("high", "🔥 ВАЖНОЕ", true), ("normal", "ДЕЛА", false), ("low", "ВТОРОСТЕПЕННОЕ", false)]
  var out: [DayRow] = []
  var left = budget - (done.isEmpty ? 0 : 1)
  var hidden = 0
  for (key, title, isHot) in groups {
    let list = open.filter { $0.priority == key }
    if list.isEmpty { continue }
    if headers {
      if left < 2 { hidden += list.count; continue }
      out.append(.header(title, list.count, isHot))
      left -= 1
    }
    for item in list {
      if left > 0 {
        out.append(.item(item))
        left -= 1
      } else {
        hidden += 1
      }
    }
  }
  if hidden > 0 { out.append(.more(hidden)) }
  if !done.isEmpty { out.append(.doneLine(done.map { $0.title })) }
  return out
}

struct ItemRow: View {
  let item: DayItem
  let day: String
  let compact: Bool

  var icon: String {
    switch item.kind {
    case "alarm": return "alarm.fill"
    case "call": return "phone.fill"
    case "message": return "envelope.fill"
    default: return "bell.fill"
    }
  }

  var body: some View {
    HStack(alignment: .center, spacing: 8) {
      Button(intent: ToggleTaskIntent(taskId: item.id, day: day)) {
        Image(systemName: item.done ? "checkmark.circle.fill" : "circle")
          .font(.system(size: compact ? 17 : 19, weight: .regular))
          .foregroundColor(item.done ? accent : (item.priority == "high" ? hot : muted))
      }
      .buttonStyle(.plain)

      VStack(alignment: .leading, spacing: 1) {
        HStack(spacing: 4) {
          Text(item.emoji).font(.system(size: compact ? 11 : 12))
          Text(item.title)
            .font(.system(size: compact ? 13 : 14, weight: item.priority == "high" ? .bold : .regular))
            .foregroundColor(item.priority == "low" ? muted : ink)
            .strikethrough(item.done)
            .lineLimit(1)
          if item.moved {
            Text("↪").font(.system(size: 11, weight: .bold)).foregroundColor(hot)
          }
        }
        if !compact, item.kind == "message", !item.message.isEmpty {
          Text("«\(item.message)»").font(.system(size: 11).italic()).foregroundColor(muted).lineLimit(1)
        } else if !compact, !item.note.isEmpty {
          Text(item.note).font(.system(size: 11)).foregroundColor(muted).lineLimit(1)
        }
      }
      Spacer(minLength: 4)
      if item.kind == "call", let phone = item.phone,
        let url = URL(string: "skr://call?phone=\(phone.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")")
      {
        Link(destination: url) {
          Label(item.time ?? "Позвонить", systemImage: "phone.fill")
            .font(.system(size: 11, weight: .semibold))
            .foregroundColor(.white)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Capsule().fill(Color(hex: "#4E9A5B")))
        }
      } else if item.kind == "message", !item.done,
        let url = URL(string: "skr://send?task=\(item.id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")")
      {
        Link(destination: url) {
          Label("Отправить", systemImage: "paperplane.fill")
            .font(.system(size: 11, weight: .semibold))
            .foregroundColor(.white)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Capsule().fill(accent))
        }
      } else if let t = item.time {
        HStack(spacing: 3) {
          Image(systemName: icon).font(.system(size: 9))
          Text(item.times.isEmpty ? t : item.times).lineLimit(1)
        }
        .font(.system(size: 11, weight: item.kind == "alarm" ? .bold : .regular))
        .foregroundColor(item.kind == "alarm" ? hot : muted)
      }
    }
  }
}

struct DayView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var title: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "ru_RU")
    f.dateFormat = "EEEE, d MMMM"
    return f.string(from: entry.date).capitalized(with: Locale(identifier: "ru_RU"))
  }

  var body: some View {
    let items = entry.snap.items(on: entry.date)
    let day = Snapshot.iso(entry.date)
    let open = items.filter { !$0.done }.count
    let large = family == .systemLarge
    let list = rows(for: items, budget: large ? 12 : 4, headers: large)

    VStack(alignment: .leading, spacing: large ? 5 : 4) {
      HStack(alignment: .firstTextBaseline) {
        Text(title).font(.system(size: large ? 17 : 14, weight: .heavy)).foregroundColor(ink).lineLimit(1)
        Spacer()
        if !items.isEmpty {
          Text(open == 0 ? "всё ✓" : "осталось \(open)")
            .font(.system(size: 11, weight: .semibold))
            .foregroundColor(open == 0 ? accent : muted)
        }
      }
      if large { Divider().overlay(Color(hex: "#ECE4D8")) }

      if items.isEmpty {
        Spacer()
        Text("На сегодня дел нет 🌿").font(.subheadline).foregroundColor(muted).frame(maxWidth: .infinity)
        Spacer()
      } else {
        ForEach(list, id: \.self) { row in
          switch row {
          case let .header(t, n, isHot):
            Text("\(t) · \(n)")
              .font(.system(size: 10, weight: .bold))
              .foregroundColor(isHot ? hot : muted)
              .padding(.top, 3)
          case let .item(item):
            ItemRow(item: item, day: day, compact: !large)
          case let .more(n):
            Text("и ещё \(n) в приложении").font(.system(size: 11)).foregroundColor(muted)
          case let .doneLine(titles):
            HStack(spacing: 4) {
              Image(systemName: "checkmark.circle.fill").foregroundColor(accent)
              Text("Сделано \(titles.count): \(titles.joined(separator: ", "))")
                .strikethrough()
                .lineLimit(1)
            }
            .font(.system(size: 11))
            .foregroundColor(muted)
            .padding(.top, 2)
          }
        }
        Spacer(minLength: 0)
      }
    }
    .containerBackground(for: .widget) { paper }
    .widgetURL(URL(string: "skr://today"))
  }
}

struct DayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "day", provider: Provider()) { entry in
      DayView(entry: entry)
    }
    .configurationDisplayName("Мой день")
    .description("Важное, дела, второстепенное и сделанное. Отмечай прямо на экране.")
    .supportedFamilies([.systemMedium, .systemLarge])
  }
}

// MARK: - Sticky notes widget

struct StickyView: View {
  let s: StickyNote
  let date: Date
  let compact: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      RoundedRectangle(cornerRadius: 2).fill(Color(hex: s.accent)).frame(width: 28, height: 4)
      Text("\(s.emoji) \(s.title)")
        .font(.system(size: compact ? 14 : 16, weight: .heavy))
        .foregroundColor(ink)
        .lineLimit(compact ? 3 : 2)
      if !s.note.isEmpty && !compact {
        Text(s.note).font(.system(size: 12).italic()).foregroundColor(muted).lineLimit(2)
      }
      if let next = s.next {
        Text("→ \(next)").font(.system(size: 12, weight: .medium)).foregroundColor(ink).lineLimit(2)
      }
      Spacer(minLength: 0)
      HStack {
        if s.total > 0 { Text("\(s.done)/\(s.total)") }
        Spacer(minLength: 0)
        if let left = daysLeft(s.deadline, from: date) { Text(left) }
      }
      .font(.system(size: 10))
      .foregroundColor(muted)
    }
    .padding(10)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(RoundedRectangle(cornerRadius: 8).fill(Color(hex: s.paper)))
  }
}

struct StickiesView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let notes = entry.snap.stickies
    Group {
      if notes.isEmpty {
        VStack(spacing: 6) {
          Text("📌").font(.title2)
          Text("Закрепи цель в приложении").font(.caption).multilineTextAlignment(.center).foregroundColor(muted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      } else {
        switch family {
        case .systemSmall:
          StickyView(s: notes[0], date: entry.date, compact: true)
        case .systemMedium:
          HStack(spacing: 8) {
            ForEach(notes.prefix(2)) { StickyView(s: $0, date: entry.date, compact: true) }
          }
        default:
          let top = Array(notes.prefix(4))
          VStack(spacing: 8) {
            HStack(spacing: 8) { ForEach(top.prefix(2)) { StickyView(s: $0, date: entry.date, compact: false) } }
            if top.count > 2 {
              HStack(spacing: 8) { ForEach(top.dropFirst(2)) { StickyView(s: $0, date: entry.date, compact: false) } }
            }
          }
        }
      }
    }
    .padding(8)
    .containerBackground(for: .widget) { paper }
  }
}

struct StickiesWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "stickies", provider: Provider()) { entry in
      StickiesView(entry: entry)
    }
    .configurationDisplayName("Стикеры целей")
    .description("Закреплённые цели и следующий шаг к ним.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

// MARK: - Lock screen

struct LockView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let open = entry.snap.items(on: entry.date).filter { !$0.done }
    Group {
      if family == .accessoryInline {
        Text(open.first.map { "\($0.priority == "high" ? "🔥" : $0.emoji) \($0.title)" } ?? "Дела сделаны ✓")
      } else {
        VStack(alignment: .leading, spacing: 1) {
          if open.isEmpty {
            Text("Всё сделано ✓").font(.headline)
          } else {
            ForEach(open.prefix(3)) { item in
              Text("\(item.priority == "high" ? "🔥 " : "")\(item.time.map { "\($0) " } ?? "")\(item.title)")
                .font(.caption)
                .fontWeight(item.priority == "high" ? .bold : .regular)
                .lineLimit(1)
            }
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
    .containerBackground(for: .widget) { Color.clear }
    .widgetURL(URL(string: "skr://today"))
  }
}

struct LockWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "lock", provider: Provider()) { entry in
      LockView(entry: entry)
    }
    .configurationDisplayName("Сегодня")
    .description("Ближайшие дела на экране блокировки.")
    .supportedFamilies([.accessoryRectangular, .accessoryInline])
  }
}

@main
struct SKRWidgets: WidgetBundle {
  var body: some Widget {
    DayWidget()
    StickiesWidget()
    LockWidget()
  }
}
