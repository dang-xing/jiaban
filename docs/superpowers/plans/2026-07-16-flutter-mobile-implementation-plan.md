# Flutter 移动端实施计划

## 约束

- 新项目：`/Users/mac/Documents/company/ai/jiaban/jiabandata-flutter`
- Dart 包名：`jiabandata_flutter`
- 初始应用标识：`com.eastsco.jiabandata`
- 固定 Flutter 3.24.5 / Dart 3.5.4，不升级 SDK。
- 第一阶段以当前 PC 可执行代码和测试为准，不引入旧设计文档中的复杂加班匹配。
- Flutter 命令串行执行；SDK 缓存锁文件被沙箱拦截时申请受控权限。

## 1. 项目骨架与依赖

创建 Android/iOS Flutter 项目，固定 `dio`、`flutter_riverpod`、`go_router`、`flutter_secure_storage`、`shared_preferences`、`sqflite`、`path`、`intl`、`json_annotation`、`file_picker` 及对应测试/生成依赖，提交 `pubspec.lock`。

建立：

- `lib/app`：入口、主题、路由、底部导航。
- `lib/core`：环境、HTTP、统一响应、会话、安全存储、SQLite、通用组件、日期与状态规则。
- `lib/features`：登录、申请、加班、本地加班、加班对比、个人中心。
- `test` 与 `integration_test`。

## 2. 网络与登录里程碑 M1

- 支持 `--dart-define=API_BASE_URL`，默认 `https://oa.eastsco.com/api`。
- 统一解析 `code/message/msg/data`；`0`、`200` 或无 code 为成功。
- Dio 普通请求 30 秒、附件 300 秒；自动注入 Bearer Token。
- 401 清除会话并跳转登录；请求错误映射为中文提示。
- Token 使用安全存储，普通偏好使用 SharedPreferences，不保存密码。
- 实现 `/auth/login`、`/auth/me`、`/auth/logout`、登录守卫、会话恢复和底部导航。

验证：响应解析、Token 注入、401、登录校验、冷启动恢复、退出清理测试；Android 模拟器可启动并进入主框架。

## 3. 纯业务规则等价迁移

将 PC 端以下规则移植为独立 Dart 纯函数：

- 本地时间解析与 `yyyy-MM-dd'T'HH:mm:ss` 格式化。
- 加班工时、跨日、倒序和精度规则。
- 申请状态、重新提交记录合并、动态业务字段与轨迹映射。
- 月度工时统计、超报校正与无效数据排除。
- 本地记录重叠、月份汇总、线上提交精确匹配。
- 加班对比四种状态与 `0.1` 小时阈值。

将现有 TypeScript 测试数据等价迁移到 Dart，并补时区、跨日、`0.01/0.1` 边界测试。

## 4. 我的申请与详情

- 分页每次 200、最多 1000 条、按 ID 去重。
- 并行读取 `/todo/initiated` 与 `/biz/hr/overtime/mine`，一侧失败不阻断另一侧。
- 补齐加班起止时间；同类型、同起止时间合并，最新为主卡片，历史可展开。
- 搜索按钮与键盘提交均重新拉取数据后过滤。
- 卡片显示类型、状态、提交时间和完整加班时间；顶部显示月度统计。
- 详情实现动态字段、附件、审批轨迹；按 `applicantActions` 控制撤销和重新提交。

## 5. 加班申请与附件

- 标题、开始、结束、工时、事由、附件移动端表单。
- 标题 80 字、事由 200 字；工时自动计算到一位小数且允许修改。
- 附件最多 5 个、单个 200MB；使用文件路径流式上传并显示进度。
- 上传中禁止提交；连续点击只发一个请求；提交不自动重试。
- 重新提交预填原记录，不复用旧附件。

## 6. SQLite 本地加班

- 建立带版本迁移的 `local_overtime` 表及用户/时间索引。
- 只允许稳定用户 ID 或用户名作为 owner key，不使用公共回退键。
- 实现新增、编辑、删除、时间重叠校验、月度汇总和移动端卡片列表。
- 默认时间 18:30–21:30，事由最多 300 字，工时只读自动计算。
- 明确提示移动端 SQLite 不会自动读取 PC IndexedDB。

## 7. 线上核对与重复提交保护

- 开始、结束时间都完全相同才算同一笔；同时间多次记录取最新状态并显示次数。
- 拒绝、撤销、退回允许进入重新提交；其他已有线上状态禁用提交。
- 提交前重新拉取线上记录并检查该时间段是否存在任一有效历史记录。
- 核对失败时禁止发送；POST 超时后先刷新线上列表，不自动重试。
- 对本地记录设置 in-flight 锁，防止双击和并发提交。

## 8. 加班对比

- 只纳入 `FINISHED/COMPLETED/PENDING/RUNNING`。
- 按开始时间月份筛选，开始时间毫秒值完全相同时一对一匹配。
- 只比较有效工时，差值绝对值 `<= 0.1` 为一致。
- 使用汇总卡片和可展开差异卡片，不使用横向表格。

## 9. 最终验证

按顺序串行执行：

1. JSON 代码生成。
2. Dart 格式检查。
3. `flutter analyze`。
4. `flutter test`。
5. Pixel_8 AVD 集成测试。
6. JDK 17 下 Android Debug APK 构建。
7. iOS Debug no-codesign 构建。

Android licenses 未接受时单独处理；当前缺 iOS 模拟器 runtime，因此只承诺 iOS 无签名编译，不声明 iOS 模拟器端到端验证。

完成标准：六个第一阶段页面可用，无横向滚动；全部单元/组件测试、静态分析、Android 集成测试、Android APK 和 iOS no-codesign 构建通过；重复提交在请求前有真实二次核对。
