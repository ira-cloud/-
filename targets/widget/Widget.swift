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

struct PathPoint: Codable, Hashable {
  let date: String
  let pct: Double
}

struct PathMark: Codable, Hashable {
  let pos: Double
  let done: Bool
}

struct GoalPathData: Codable, Identifiable {
  let id: String
  let title: String
  let emoji: String
  let accent: String
  let pct: Double
  let plan: Double
  let hasPlan: Bool
  let status: String
  let statusLabel: String
  let aLabel: String
  let bLabel: String
  let nowLabel: String
  let start: String
  let end: String
  let forecast: String
  let fact: [PathPoint]
  let marks: [PathMark]
}

struct WheelSphere: Codable, Hashable {
  let short: String
  let score: Int
  let color: String
  let soft: String
}

struct WheelData: Codable {
  let avg: Double
  let spheres: [WheelSphere]
}

struct Snapshot: Codable {
  let updatedAt: String
  let stickies: [StickyNote]
  var days: [DayList]
  var paths: [GoalPathData]? = nil
  var wheel: WheelData? = nil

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
      ],
      paths: [
        GoalPathData(
          id: "1", title: "Запустить Инстаграм", emoji: "📸", accent: "#E1306C", pct: 30, plan: 31, hasPlan: true, status: "ok",
          statusLabel: "Идём по плану", aLabel: "5 000", bLabel: "20 000", nowLabel: "9 500 подписчиков",
          start: "2026-10-01", end: "2027-03-31", forecast: "2027-04-06",
          fact: [PathPoint(date: "2026-10-01", pct: 0), PathPoint(date: "2026-11-01", pct: 20), PathPoint(date: today, pct: 30)],
          marks: [PathMark(pos: 25, done: true), PathMark(pos: 50, done: false), PathMark(pos: 75, done: false), PathMark(pos: 100, done: false)]),
        GoalPathData(
          id: "2", title: "Проект дома", emoji: "🏡", accent: "#8D6E63", pct: 25, plan: 40, hasPlan: true, status: "late",
          statusLabel: "Отстаём", aLabel: "старт", bLabel: "4 шага", nowLabel: "1 из 4",
          start: "2026-10-15", end: "2027-01-31", forecast: "",
          fact: [PathPoint(date: "2026-10-15", pct: 0), PathPoint(date: today, pct: 25)],
          marks: [PathMark(pos: 25, done: true), PathMark(pos: 50, done: false), PathMark(pos: 75, done: false), PathMark(pos: 100, done: false)]),
      ],
      wheel: WheelData(avg: 5.8, spheres: [
        WheelSphere(short: "Здоровье", score: 6, color: "#d9822b", soft: "#fbe6cf"), WheelSphere(short: "Отдых", score: 4, color: "#d9822b", soft: "#fbe6cf"),
        WheelSphere(short: "Рост", score: 5, color: "#d9822b", soft: "#fbe6cf"), WheelSphere(short: "Цели", score: 8, color: "#3c8f4c", soft: "#d8eed8"),
        WheelSphere(short: "Партнёры", score: 7, color: "#3c8f4c", soft: "#d8eed8"), WheelSphere(short: "Обучение", score: 6, color: "#3c8f4c", soft: "#d8eed8"),
        WheelSphere(short: "Бюджет", score: 7, color: "#3473c9", soft: "#d8e6f8"), WheelSphere(short: "Накопления", score: 5, color: "#3473c9", soft: "#d8e6f8"),
        WheelSphere(short: "Инвестиции", score: 4, color: "#3473c9", soft: "#d8e6f8"), WheelSphere(short: "Любовь", score: 6, color: "#c9405f", soft: "#f8d9e1"),
        WheelSphere(short: "Семья", score: 7, color: "#c9405f", soft: "#f8d9e1"), WheelSphere(short: "Друзья", score: 3, color: "#c9405f", soft: "#f8d9e1"),
      ])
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

// MARK: - "Путь к цели": point A → B with "Вы здесь", plan vs fact chart

func isoDate(_ s: String) -> Date? {
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_US_POSIX")
  f.timeZone = .current
  f.dateFormat = "yyyy-MM-dd"
  return f.date(from: s)
}

func statusColor(_ s: String) -> Color {
  switch s {
  case "ok", "done": return Color(hex: "#3c8f4c")
  case "behind": return Color(hex: "#C98A12")
  case "late": return hot
  default: return muted
  }
}

struct TrackView: View {
  let p: GoalPathData

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack(spacing: 4) {
        Text("\(p.emoji) \(p.title)").font(.system(size: 13, weight: .heavy)).foregroundColor(ink).lineLimit(1)
        Spacer(minLength: 4)
        Text(p.statusLabel).font(.system(size: 10, weight: .bold)).foregroundColor(statusColor(p.status))
      }
      GeometryReader { geo in
        let w = geo.size.width
        let x = { (v: Double) in 7 + (w - 14) * CGFloat(min(100, max(0, v))) / 100 }
        ZStack(alignment: .leading) {
          Capsule().fill(Color(hex: "#ECE4D8")).frame(height: 6).offset(x: 0, y: 0)
          Capsule().fill(Color(hex: p.accent)).frame(width: max(6, x(p.pct)), height: 6)
          ForEach(Array(p.marks.enumerated()), id: \.offset) { _, m in
            Circle().fill(m.done ? Color(hex: p.accent) : paper).overlay(Circle().stroke(m.done ? Color(hex: p.accent) : muted, lineWidth: 1))
              .frame(width: 6, height: 6).position(x: x(m.pos), y: geo.size.height / 2)
          }
          if p.hasPlan {
            Rectangle().fill(ink).frame(width: 2, height: 14).position(x: x(p.plan), y: geo.size.height / 2)
          }
          Circle().fill(Color(hex: p.accent)).overlay(Circle().stroke(Color.white, lineWidth: 2))
            .frame(width: 14, height: 14).position(x: x(p.pct), y: geo.size.height / 2)
        }
      }
      .frame(height: 16)
      HStack {
        Text("А · \(p.aLabel)").lineLimit(1)
        Spacer(minLength: 4)
        Text("Вы здесь: \(p.nowLabel)").fontWeight(.bold).foregroundColor(ink).lineLimit(1)
        Spacer(minLength: 4)
        Text("Б · \(p.bLabel)").lineLimit(1)
      }
      .font(.system(size: 10))
      .foregroundColor(muted)
    }
  }
}

struct BurnUpView: View {
  let p: GoalPathData
  let today: Date

  var body: some View {
    GeometryReader { geo in
      let w = geo.size.width, h = geo.size.height
      let ml: CGFloat = 26, mr: CGFloat = 46, mt: CGFloat = 12, mb: CGFloat = 14
      let s = isoDate(p.start) ?? today
      let e0 = isoDate(p.end) ?? today
      let fc = isoDate(p.forecast)
      let e = max(e0, fc ?? e0)
      let span = max(1, e.timeIntervalSince(s))
      let X = { (d: Date) in ml + (w - ml - mr) * CGFloat(max(0, d.timeIntervalSince(s)) / span) }
      let Y = { (v: Double) in mt + (h - mt - mb) * CGFloat(1 - v / 100) }
      let accentColor = Color(hex: p.accent)
      let pts = p.fact.compactMap { f in isoDate(f.date).map { CGPoint(x: X($0), y: Y(f.pct)) } }
      ZStack {
        ForEach([0.0, 50.0, 100.0], id: \.self) { v in
          Path { path in
            path.move(to: CGPoint(x: ml, y: Y(v)))
            path.addLine(to: CGPoint(x: w - mr, y: Y(v)))
          }.stroke(Color(hex: "#ECE4D8"), lineWidth: 1)
          Text("\(Int(v))%").font(.system(size: 8)).foregroundColor(muted).position(x: ml - 12, y: Y(v))
        }
        Path { path in
          path.move(to: CGPoint(x: X(s), y: Y(0)))
          path.addLine(to: CGPoint(x: X(e0), y: Y(100)))
        }.stroke(muted, style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
        if let fc, let last = pts.last, p.pct < 100 {
          Path { path in
            path.move(to: last)
            path.addLine(to: CGPoint(x: X(fc), y: Y(100)))
          }.stroke(statusColor(p.status), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [1.5, 4]))
        }
        Path { path in
          path.move(to: CGPoint(x: X(today), y: mt - 4))
          path.addLine(to: CGPoint(x: X(today), y: h - mb))
        }.stroke(muted, style: StrokeStyle(lineWidth: 0.8, dash: [2, 3]))
        Path { path in
          guard let first = pts.first else { return }
          path.move(to: first)
          for pt in pts.dropFirst() { path.addLine(to: pt) }
        }.stroke(accentColor, style: StrokeStyle(lineWidth: 2.2, lineJoin: .round))
        Circle().fill(paper).overlay(Circle().stroke(ink, lineWidth: 1.5)).frame(width: 9, height: 9).position(x: X(e0), y: Y(100))
        Text("Точка Б").font(.system(size: 9, weight: .bold)).foregroundColor(ink).position(x: X(e0) + 24, y: Y(100))
        if let last = pts.last {
          Circle().fill(accentColor).overlay(Circle().stroke(Color.white, lineWidth: 1.5)).frame(width: 10, height: 10).position(last)
          Text("\(Int(p.pct))%").font(.system(size: 9, weight: .bold)).foregroundColor(ink).position(x: last.x + 14, y: last.y + 10)
        }
      }
    }
  }
}

struct PathsView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let paths = entry.snap.paths ?? []
    Group {
      if paths.isEmpty {
        VStack(spacing: 6) {
          Text("🎯").font(.title2)
          Text("Закрепи 📌 цель в приложении").font(.caption).foregroundColor(muted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      } else if family == .systemLarge {
        VStack(alignment: .leading, spacing: 8) {
          TrackView(p: paths[0])
          if !paths[0].end.isEmpty {
            BurnUpView(p: paths[0], today: entry.date).frame(maxHeight: 150)
          }
          ForEach(paths.dropFirst().prefix(2)) { p in
            Divider().overlay(Color(hex: "#ECE4D8"))
            TrackView(p: p)
          }
          Spacer(minLength: 0)
        }
      } else {
        VStack(alignment: .leading, spacing: 10) {
          ForEach(paths.prefix(2)) { TrackView(p: $0) }
          Spacer(minLength: 0)
        }
      }
    }
    .containerBackground(for: .widget) { paper }
  }
}

struct PathsWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "path", provider: Provider()) { entry in
      PathsView(entry: entry)
    }
    .configurationDisplayName("Путь к цели")
    .description("Точка А → Б: где ты сейчас, план и прогноз.")
    .supportedFamilies([.systemMedium, .systemLarge])
  }
}

// MARK: - Balance wheel

struct RingSegment: Shape {
  let r1: CGFloat
  let r2: CGFloat
  let a1: Double
  let a2: Double

  func path(in rect: CGRect) -> Path {
    let c = CGPoint(x: rect.midX, y: rect.midY)
    var p = Path()
    p.addArc(center: c, radius: r2, startAngle: .radians(a1), endAngle: .radians(a2), clockwise: false)
    p.addArc(center: c, radius: r1, startAngle: .radians(a2), endAngle: .radians(a1), clockwise: true)
    p.closeSubpath()
    return p
  }
}

struct WheelShape: View {
  let wheel: WheelData

  var body: some View {
    GeometryReader { geo in
      let R = min(geo.size.width, geo.size.height) / 2
      let r0 = R * 0.28
      let step = (R - r0) / 10
      ZStack {
        ForEach(Array(wheel.spheres.enumerated()), id: \.offset) { j, s in
          let a1 = (-90 + 30 * Double(j) + 1) * .pi / 180
          let a2 = (-90 + 30 * Double(j + 1) - 1) * .pi / 180
          ForEach(1...10, id: \.self) { v in
            RingSegment(r1: r0 + CGFloat(v - 1) * step + 0.4, r2: r0 + CGFloat(v) * step - 0.4, a1: a1, a2: a2)
              .fill(v <= s.score ? Color(hex: s.color).opacity(0.55 + Double(v) * 0.045) : Color(hex: s.soft))
          }
        }
        VStack(spacing: 0) {
          Text(String(format: "%.1f", wheel.avg).replacingOccurrences(of: ".", with: ","))
            .font(.system(size: R * 0.2, weight: .heavy)).foregroundColor(ink)
          Text("из 10").font(.system(size: R * 0.09)).foregroundColor(muted)
        }
      }
      .frame(width: geo.size.width, height: geo.size.height)
    }
  }
}

struct WheelWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let w = entry.snap.wheel ?? Snapshot.preview.wheel!
    Group {
      if family == .systemSmall {
        WheelShape(wheel: w)
      } else {
        HStack(spacing: 12) {
          WheelShape(wheel: w).aspectRatio(1, contentMode: .fit)
          VStack(alignment: .leading, spacing: 4) {
            Text("Колесо баланса").font(.system(size: 14, weight: .heavy)).foregroundColor(ink)
            Text("Подтянуть:").font(.system(size: 11, weight: .bold)).foregroundColor(muted)
            ForEach(w.spheres.sorted { $0.score < $1.score }.prefix(3), id: \.self) { s in
              HStack(spacing: 5) {
                Circle().fill(Color(hex: s.color)).frame(width: 7, height: 7)
                Text(s.short).font(.system(size: 12)).foregroundColor(ink)
                Spacer(minLength: 0)
                Text("\(s.score)").font(.system(size: 12, weight: .bold)).foregroundColor(Color(hex: s.color))
              }
            }
            Spacer(minLength: 0)
          }
        }
      }
    }
    .containerBackground(for: .widget) { paper }
    .widgetURL(URL(string: "skr://personal"))
  }
}

struct WheelWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "wheel", provider: Provider()) { entry in
      WheelWidgetView(entry: entry)
    }
    .configurationDisplayName("Колесо баланса")
    .description("12 сфер жизни и что подтянуть.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}

@main
struct SKRWidgets: WidgetBundle {
  var body: some Widget {
    DayWidget()
    PathsWidget()
    StickiesWidget()
    WheelWidget()
    LockWidget()
  }
}
