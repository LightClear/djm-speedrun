# JavaWeb 答辩参考答案

每题 15 分。先用自己的话作答，再对照要点。项目示例取自 G04 智能排班助手课程版，代码和命令为答辩速记片段。

可对照 [Spring 声明式事务](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)复习代理和自调用问题，结合 OWASP 的[密码存储](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)和[访问控制](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)指南复习认证与授权。

## A01 GET、POST、PUT、DELETE 的语义分别是什么？为什么修改和删除不用 GET？

### 精简版

1. GET 读，POST 提交或创建。
2. PUT 指定地址整体替换，DELETE 删除。
3. GET、PUT、DELETE 幂等，POST 未必。
4. GET 可能被预取，审批或删除不能用它。

### 完整版

1. GET 用来读取资源，应当安全且幂等。例如查询一条正式安排。
2. POST 提交数据供处理，常用于创建资源，重复请求可能新增多条记录。
3. PUT 在指定 URI 创建或整体替换资源。DELETE 请求删除该 URI 对应的资源关联，两者的预期效果都幂等。
4. 浏览器可能预取链接，缓存也可能复用 GET 结果。若用 GET 审批或删除，打开链接就可能误操作。
5. G04 用 `GET /api/v1/analytics/assignments/{id}` 查详情，用 `POST /api/v1/change-groups/{id}/publish` 发起发布。

```http
GET /api/shifts/7

POST /api/shifts
Content-Type: application/json

{"name":"早班","hours":8}

PUT /api/shifts/7
Content-Type: application/json

{"name":"晚班","hours":8}

DELETE /api/shifts/7
```

## A02 400、401、403、404、500 分别说明什么问题？

### 精简版

1. 400 参数或格式错。
2. 401 未认证或凭据失效。
3. 403 已登录但缺少权限。
4. 404 路径或资源不存在。
5. 500 服务器异常，按请求编号查日志。

### 完整版

1. 400 表示请求本身有问题，例如必填参数缺失、日期无法转换或请求体格式错误。
2. 401 表示缺少有效认证，例如未登录或 Token 已过期，需重新取得凭据。
3. 403 表示服务器拒绝执行，在本项目中常见于账号已登录却没有所需动作或范围授权。
4. 404 表示目标资源未找到，例如路径写错，或查询的安排不存在。
5. 500 表示服务端遇到意外错误。记录请求关联编号，查后端异常堆栈，避免向用户返回内部细节。

```java
// 同一个详情接口，在不同失败分支返回对应状态
if (id <= 0) return ResponseEntity.badRequest().build();         // 400
if (actor == null) return ResponseEntity.status(401).build();   // 401
if (!canRead(actor, id)) return ResponseEntity.status(403).build();
return ResponseEntity.of(service.findById(id)); // Optional 为空返回 404
// 未预期异常交给全局处理器，返回 500 并记录请求编号
```

## A03 Session 与 Token（JWT）认证有什么区别？

### 精简版

1. Session 在服务端存状态，客户端带会话 ID。
2. 多实例需共享会话或保持亲和。
3. 签名 JWT 自带声明，各副本可验签。
4. G04 仍查当前授权，提前撤销需服务端配合。

### 完整版

1. Session 方案把登录状态保存在服务端，浏览器通常用 Cookie 携带会话 ID，服务器据此查找会话。
2. 多实例部署时一般需要共享会话或会话亲和，服务端删除会话即可让对应凭据失效。
3. 签名 JWT 携带身份和有效期，服务端可独立验签并核对声明。多个副本可以共享验证配置，无须共享登录会话。
4. JWT 未到期时仅删除客户端副本无法撤销已泄漏的令牌。可缩短有效期或增加服务端撤销检查。
5. G04 课程环境用 Bearer JWT 标识账号，实际业务权限仍按当前授权查询。Cookie 也能承载令牌，载体和认证机制是两个维度。

```http
# 方案一：浏览器带会话 ID，服务端据此查询会话
GET /api/v1/session HTTP/1.1
Cookie: JSESSIONID=<会话ID>

# 方案二：携带 JWT，服务端验签并核对有效期
GET /api/v1/session HTTP/1.1
Authorization: Bearer <签名JWT>
```

## A04 Spring Boot 的起步依赖和 application.yml 分别起什么作用？

### 精简版

1. Starter 打包常用依赖，Boot 管版本。
2. 自动配置按条件创建 Bean。
3. application.yml 管端口、数据源等参数。
4. 用 profile 和环境变量切换环境。

### 完整版

1. 起步依赖把一类功能常用的库组合起来，由 Spring Boot 的依赖管理协调版本。
2. 例如引入 `spring-boot-starter-web` 后可使用 Spring MVC、JSON 转换和默认内嵌服务器。
3. 自动配置根据类路径、已有 Bean 和配置条件创建所需组件。
4. `application.yml` 保存运行参数，例如服务端口和数据源地址。用 profile 和环境变量切换开发、演示环境。

```yaml
# pom.xml 引入 spring-boot-starter-web 提供 Web 开发依赖
# application.yml 配置运行参数
server:
  port: 8080
spring:
  application:
    name: schedule-api
  datasource:
    url: ${T34_DB_URL}
```

## A05 数据库密码等配置为什么不能写死在代码里？如何外置？

### 精简版

1. 写死密码会随仓库和产物泄漏。
2. 轮换还要重新构建。
3. 配置用占位符，部署时注入。
4. G04 用 Secret 提供数据库密码，日志脱敏。

### 完整版

1. 写进代码的密码可能随 Git 历史、构建产物或日志扩散，轮换还得重新构建。
2. 把配置项和实际值分开，部署时从受控环境变量或挂载的密钥文件提供值。
3. Spring Boot 可以用占位符 `spring.datasource.password: ${T34_DB_PASSWORD}` 读取部署环境。
4. G04 在集群里通过 Secret 的 secretKeyRef 注入该变量。仓库保留模板，日志避免打印完整配置。

```yaml
# application.yml 只写变量名，运行时读取环境变量
spring:
  datasource:
    username: ${T34_DB_USER}
    password: ${T34_DB_PASSWORD}
---
# K8s 后端容器配置片段
env:
  - name: T34_DB_PASSWORD
    valueFrom:
      secretKeyRef: { name: g04-secret, key: mysql-password }
```

## A06 @RequestParam、@PathVariable、@RequestBody 分别用于什么场景？

### 精简版

1. @RequestParam 接查询或表单参数。
2. @PathVariable 取路径里的资源 ID。
3. @RequestBody 接 JSON 并转 DTO。
4. 查安排传 ID 和范围，提交审查传请求体。

### 完整版

1. `@RequestParam` 绑定查询参数或表单参数，例如 `?scope_id=demo`，也能设置可选和默认值。
2. `@PathVariable` 从路由模板取资源标识，例如 `/assignments/{id}` 中的 id。
3. `@RequestBody` 用消息转换器把请求体反序列化为对象，常用于接收 JSON DTO。
4. G04 查安排详情同时接收路径 ID 和查询参数 scope_id，提交审查时用 `@Valid @RequestBody` 接收决定内容。

```java
// GET /assignments/7?scope_id=demo
@GetMapping("/assignments/{id}")
public AssignmentVO detail(@PathVariable("id") String id,
        @RequestParam("scope_id") String scope) {
    return service.detail(id, scope);
}
// POST /assignments，JSON 请求体转为 DTO
@PostMapping("/assignments")
public AssignmentVO create(@Valid @RequestBody CreateDTO body) {
    return service.create(body);
}
```

## A07 MyBatis 中 #{} 与 $ {} 有什么区别？为什么  ${} 有 SQL 注入风险？

### 精简版

1. #{} 用预编译占位，绑定数据值。
2. ${} 直接拼文本，有注入风险。
3. 关键词用 CONCAT 配合 #{}。
4. 列名、排序方向用白名单映射。

### 完整版

1. `#{}` 使用预编译参数占位，MyBatis 通过 PreparedStatement 绑定值，例如 `WHERE id = #{id}`。
2. `${}` 会把文本直接拼进 SQL，外部输入可能改变 SQL 结构，带来注入风险。
3. 状态、日期、关键词都应绑定为值，模糊搜索可用 `LIKE CONCAT('%', #{keyword}, '%')`。
4. 列名和排序方向不能当普通值绑定。按白名单把允许的选项映射为固定 SQL 片段，拒绝未知字段。

```xml
<!-- 值交给 #{} 绑定，排序字段从固定选项中选取 -->
<select id="search" resultType="Ticket">
  SELECT id, title FROM ticket
  WHERE title LIKE CONCAT('%', #{keyword}, '%')
  ORDER BY
  <choose>
    <when test="sort == 'title'">title</when>
    <otherwise>id</otherwise>
  </choose>
</select>
<!-- 避免直接写 ORDER BY ${sort} 拼接外部输入 -->
```

## A08 动态 SQL 或条件构造器解决什么问题？

### 精简版

1. 多个筛选项可选，避免为组合重复写 SQL。
2. 用 if 或条件构造器按需拼条件。
3. where 处理首个 AND 和空条件。
4. 授权范围必加，列表和计数共用过滤条件。

### 完整版

1. 列表筛选往往有多个可选项，为每种组合写一条 SQL 会重复很多内容。
2. MyBatis 可以用 `<if>` 判断参数，再用 `<where>` 自动处理空条件和开头多余的 AND。
3. MyBatis-Plus 的条件构造器也可按条件追加，例如 `wrapper.eq(status != null, "status", status)`。
4. G04 正式安排按范围、日期和状态筛选。授权范围始终生效，列表与计数共用筛选逻辑。

```xml
<select id="list" resultType="Ticket">
  SELECT id, title, status FROM ticket
  <where>
    scope_id = #{authorizedScope}
    <if test="status != null">
      AND status = #{status}
    </if>
    <if test="keyword != null and keyword != ''">
      AND title LIKE CONCAT('%', #{keyword}, '%')
    </if>
  </where>
</select>
```

## A09 分页查询的基本原理是什么？为什么需要查询总数？

### 精简版

1. 分页只取本页，减少传输和渲染。
2. 偏移量为 (页码−1)×页大小。
3. 按时间和 ID 稳定排序后用 LIMIT、OFFSET。
4. 同条件 COUNT 算总页数。

### 完整版

1. 分页把大量结果拆成小批次返回，降低单次数据库传输和前端渲染开销。
2. 页码从 1 开始时，`offset = (page - 1) * size`。每页 20 条，第 3 页从偏移 40 开始。
3. 先稳定排序再截取，例如 `ORDER BY start_time, id LIMIT #{size} OFFSET #{offset}`，ID 用于区分相同时间。
4. 用相同筛选条件做 COUNT，前端才能显示总记录数、总页数和末页。只需“加载更多”时也可以只判断是否有下一页。

```sql
-- 第 3 页，每页 20 条，跳过 (3 - 1) × 20 = 40 条
SELECT id, start_time FROM assignment
WHERE scope_id = #{scopeId}
ORDER BY start_time, id LIMIT 20 OFFSET 40;

-- 用相同条件算总记录数
SELECT COUNT(*) FROM assignment WHERE scope_id = #{scopeId};
```

## A10 Entity、DTO、VO 有什么区别？

### 精简版

1. Entity 映射数据库表。
2. DTO 接收和校验允许传入的字段。
3. VO 返回页面需要的字段，可合并多表并脱敏。
4. 查询安排用分页 DTO，详情返回 VO。

### 完整版

1. Entity 对应持久化对象，字段贴近表结构，例如用户 ID、密码散列、状态。
2. DTO 用于传递数据，接口入参只接收允许提交的字段，并加校验规则。
3. VO 面向页面输出，可以合并多表字段，省去内部标记、密码等敏感信息。
4. G04 的 `AssignmentPageQueryDto` 接收筛选和分页，`AssignmentDetailVo` 返回安排详情，两者随接口需求独立演进。

```java
// Entity 对应数据库记录
record UserEntity(long id, String name, String passwordHash) {}
// DTO 只接受可修改的字段
record RenameDTO(@NotBlank String name) {}
// VO 仅向页面输出公开字段
record UserVO(long id, String name) {}
UserVO toView(UserEntity user) {
    return new UserVO(user.id(), user.name());
}
```

## A11 统一响应 Result 有什么好处？

### 精简版

1. Result 统一业务码、提示和数据。
2. 泛型保留具体返回类型。
3. 前端统一解包，按错误码处理。
4. G04 创建仍返回 HTTP 201，失败保留 4xx 或 5xx。

### 完整版

1. 统一响应约定业务码、提示信息和数据字段，让不同接口的调用方式一致。
2. `Result<T>` 用泛型保留具体类型，列表、详情都可以使用同一层包装。
3. 前端拦截器统一解包和提示，失败时可结合稳定业务错误码与请求编号定位问题。
4. G04 成功体 code 为 200，创建仍可用 HTTP 201，异步受理用 202。失败保留 4xx 或 5xx，健康检查按约定单独返回。

```java
record Result<T>(int code, String message, T data) {}

@PostMapping("/shifts")
public ResponseEntity<Result<ShiftVO>> create(@Valid @RequestBody ShiftDTO dto) {
    ShiftVO shift = service.create(dto);
    // HTTP 201 表示已创建，业务码 200 表示成功
    return ResponseEntity.status(201).body(new Result<>(200, "已创建", shift));
}
```

## A12 Controller、Service、Mapper 各自的职责是什么？

### 精简版

1. Controller 收参、校验、响应。
2. Service 管规则、授权、事务。
3. Mapper 执行 SQL 并映射结果。
4. 发布时先验审查和冲突，再写班表与通知。

### 完整版

1. Controller 处理路由、参数绑定、入口校验和响应，把当前身份与 DTO 交给业务层。
2. Service 执行业务规则、权限检查和事务控制，组织多个数据操作。
3. Mapper 负责 SQL、参数绑定和结果映射，专注读写数据库。
4. 例如发布班表时，Controller 接收发布请求，Service 检查审查状态和资源冲突，再调用持久层写正式安排、事件和通知。

```java
// Controller 接收请求，委托给 Service
@GetMapping("/tickets/{id}")
public TicketVO detail(@PathVariable long id, Principal actor) {
    return service.detail(actor.getName(), id);
}

// Service 先校验权限，再通过 Mapper 查库
public TicketVO detail(String actor, long id) {
    checkReadPermission(actor, id);
    return mapper.findDetail(id);
}

// Mapper 接口中的方法
@Select("SELECT id, title FROM ticket WHERE id = #{id}")
TicketVO findDetail(@Param("id") long id);
```

## A13 @Transactional 的作用是什么？

### 精简版

1. @Transactional 划定事务边界。
2. 通过 Spring 代理进入，同事务写入一起提交或回滚。
3. 默认回滚运行时异常和 Error，受检异常配 rollbackFor。
4. 发布写通知失败，班表也应回滚。

### 完整版

1. `@Transactional` 声明事务边界，适合标在一次完整业务操作对应的 Service 方法上。
2. 默认代理模式下，调用经过 Spring 代理后会按传播规则开启或加入事务，同一事务中的数据库修改一起提交或回滚。
3. 默认遇到未捕获的 RuntimeException 或 Error 会回滚，受检异常可用 `rollbackFor = Exception.class` 明确配置。
4. G04 发布时，正式班表、状态事件、通知交接和幂等记录一起提交。写通知失败时，已写的安排也应撤销。

```java
// 从其他 Bean 调用这个 Service 方法
@Transactional(rollbackFor = Exception.class)
public void publish(long planId) {
    checkPublishPermission(planId);
    plans.markPublished(planId);
    // 两次写入使用同一数据源，通知入库失败则一起回滚
    if (notifications.insertFor(planId) == 0) {
        throw new IllegalStateException("通知写入失败");
    }
}
```

## A14 @RestControllerAdvice 如何实现全局异常处理？

### 精简版

1. @RestControllerAdvice 集中处理异常。
2. @ExceptionHandler 按类型匹配。
3. 返回对应 HTTP 状态和统一错误体。
4. 记录关联号，500 不暴露内部堆栈。

### 完整版

1. `@RestControllerAdvice` 集中处理多个控制器抛出的异常，处理结果默认写入响应体。
2. 用 `@ExceptionHandler` 指定异常类型，可分别处理校验异常、业务异常和未预期异常。
3. 用 ResponseEntity 或响应状态注解设置 HTTP 状态，并返回统一错误结构，例如参数错误 400、状态冲突 409。
4. 记录脱敏上下文和请求编号，意外异常返回通用提示，前端凭错误码处理，无需每个 Controller 重复捕获。

```java
@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(StateConflictException.class)
    ResponseEntity<Result<Void>> handleConflict(StateConflictException ex) {
        return ResponseEntity.status(409)
            .body(new Result<>(409, "状态已变更，请刷新", null));
    }
}
```

## A15 @Valid 参数校验如何工作？校验失败后如何返回给前端？

### 精简版

1. DTO 字段声明 @NotBlank、@Min 等约束。
2. @Valid 触发绑定后的校验。
3. 全局捕获校验异常，返回 400 和字段提示。
4. 前端定位输入框，Service 再查排班冲突。

### 完整版

1. 引入校验依赖，在 DTO 字段声明约束，例如名称用 `@NotBlank`、人数用 `@NotNull @Min(1)`。
2. 参数写成 `@Valid @RequestBody CreateDto dto`，Spring MVC 在反序列化后触发 Bean Validation。
3. 常规请求体校验失败会抛出 MethodArgumentNotValidException，全局处理器可提取字段名和错误提示并返回 400。
4. 前端把提示放到相应输入框旁。库存、排班冲突等依赖数据库的规则还要在 Service 判断。

```java
record ShiftDTO(@NotBlank String name, @NotNull @Min(1) Integer count) {}

@PostMapping("/shifts")
public ShiftVO save(@Valid @RequestBody ShiftDTO dto) {
    return service.save(dto);
}

// 在全局异常处理器中返回首个字段错误
@ExceptionHandler(MethodArgumentNotValidException.class)
ResponseEntity<String> invalid(MethodArgumentNotValidException ex) {
    var error = ex.getBindingResult().getFieldError();
    String msg = error == null ? "参数错误" : error.getField() + error.getDefaultMessage();
    return ResponseEntity.badRequest().body(msg);
}
```

## A16 日志有哪些级别？哪些信息不能写入日志？

### 精简版

1. TRACE、DEBUG 查细节。
2. INFO 记关键操作，WARN 记风险，ERROR 记失败。
3. 发布日志留对象 ID、结果和请求编号。
4. 不记密码、密钥、令牌或敏感个人信息。

### 完整版

1. 常见日志级别从细到粗为 TRACE、DEBUG、INFO、WARN、ERROR，可按环境设置输出门槛。
2. TRACE 和 DEBUG 适合跟踪细节，INFO 记录关键业务节点，WARN 记录异常征兆，ERROR 记录失败和异常。
3. 记录时间、请求编号、必要的对象 ID 和处理结果，避免输出密码、密钥、完整 JWT、Cookie 和敏感个人信息。
4. G04 可用 `X-Correlation-Id` 串起一次发布的请求与脱敏日志，定位失败时无须复制用户凭据。

```java
// SLF4J 使用占位符，仅记录必要标识与结果
log.trace("进入发布校验");
log.debug("冲突数={}", conflictCount);
log.info("发布成功 planId={} requestId={}", planId, requestId);
log.warn("审查未通过 planId={}", planId);
log.error("发布失败 requestId={}", requestId);
// 不记录密码、Authorization 请求头或整个请求体
```

## A17 密码为什么不能明文存储？BCrypt 的加盐起什么作用？

### 精简版

1. 明文泄漏会直接暴露密码。
2. BCrypt 用可调计算成本做单向散列。
3. 独立随机盐让相同密码结果不同，抵抗预计算。
4. 注册存编码结果，登录用 matches 验证。

### 完整版

1. 明文存储会使泄漏的数据库或备份直接暴露全部口令，复用密码的其他账号也受影响。
2. BCrypt 是带计算成本的单向密码散列算法，注册时保存编码结果，登录时用 `encoder.matches(raw, encoded)` 验证。
3. 每次编码使用独立随机盐，同一密码也会得到不同结果，防止直接比对相同口令和复用预计算结果。
4. 盐和成本参数随散列结果一起保存，由成熟库生成和解析。G04 登录还会核对账号是否启用。

```java
var encoder = new BCryptPasswordEncoder();
String stored = encoder.encode(rawPassword); // 注册时保存编码结果
String another = encoder.encode(rawPassword);
System.out.println(stored.equals(another)); // 随机盐不同，通常为 false
boolean ok = encoder.matches(rawPassword, stored); // 登录时验证，true
```

## A18 JWT 由哪三部分组成？签名的作用是什么？

### 精简版

1. 签名 JWT 有头部、载荷、签名三段。
2. 头部描述算法，载荷放身份和期限，编码可读。
3. 验签检查头部与载荷是否被篡改。
4. 还要验签发方、有效期和当前授权。

### 完整版

1. 常见签名 JWT 的紧凑格式由 Header、Payload、Signature 三段组成，用点分隔。
2. Header 说明算法等信息，Payload 放主体、签发方、过期时间等声明。前两段经 Base64URL 编码，内容可读取。
3. 服务端用预先认可的算法和密钥验证签名，确认头部和载荷未被篡改，并核对有效期和签发方。
4. G04 课程版使用签名令牌标识账号，服务端还会查当前授权。载荷里不放密码、私钥或敏感业务数据。

```java
// Spring Security 示例，decoder 已配置可信密钥、算法、签发方与时间校验
// 输入为 header.payload.signature，使用库校验后再读主体
Jwt jwt = decoder.decode(bearerToken);
String actorId = jwt.getSubject();
checkCurrentGrant(actorId, "plan.edit", scopeId);
```

## A19 拦截器的执行流程是什么？哪些接口应放行？

### 精简版

1. preHandle 顺序执行，false 可拦截。
2. 正常处理后 postHandle 逆序执行。
3. afterCompletion 逆序清理。
4. 按需放行登录、公开资源和健康检查，业务接口核权。

### 完整版

1. Spring MVC 匹配到处理器后按顺序调用拦截器 preHandle，返回 false 可中止请求，拒绝时要给出合适响应。
2. 放行后执行 Controller，正常返回时按逆序调用 postHandle。
3. 请求处理结束后，已通过 preHandle 的拦截器按逆序执行 afterCompletion，可清理上下文和记录耗时。
4. 登录、明确公开的注册入口、必要健康检查和公开静态资源按需放行，业务接口默认检查，调试文档仅在允许的环境开放。
5. G04 先在过滤器验证令牌，再由拦截器核对账号状态，Service 校验动作与业务范围。

```java
// WebMvcConfigurer 中注册拦截器
@Override
public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(loginInterceptor)
        .addPathPatterns("/api/**")
        .excludePathPatterns("/api/login", "/api/v1/health", "/api/v1/live");
}
// 正常执行：preHandle → Controller → postHandle → afterCompletion
```

## A20 mvn package 产生什么？java -jar 如何运行？健康检查接口有什么作用？

### 精简版

1. mvn package 编译、测试、打包到 target。
2. Boot 重打包生成可执行 JAR。
3. 注入配置后 java -jar app.jar。
4. G04 用 health 查就绪，live 查存活。

### 完整版

1. `mvn package` 执行到打包阶段，通常包含编译和测试，产物在 target 目录，具体格式由项目配置决定。
2. Spring Boot 配好重新打包插件后，可执行 JAR 包含应用类、依赖和启动入口。
3. G04 运行镜像用 Java 21，把产物复制为 app.jar，注入数据库配置后执行 `java -jar app.jar`。
4. 健康接口供启动检测和流量调度使用。G04 以 `/api/v1/health` 判断就绪，用 `/api/v1/live` 判断进程是否存活。

```sh
# 在后端工程目录打包，启动前注入所需环境变量
mvn package
java -jar target/scheduling-backend-0.1.0-SNAPSHOT.jar
# 在另一个终端分别验证存活和就绪
curl -i http://localhost:8080/api/v1/live
curl -i http://localhost:8080/api/v1/health
```

## B01 为设备预约设计 RESTful 接口：创建、取消、查询我的预约、查询某设备的预约。

### 精简版

1. POST 创建预约，校验时段，冲突返回 409。
2. POST 取消记录，校验归属和状态。
3. GET /me/reservations 按登录人查。
4. GET /devices/{id}/reservations 查设备占用。

### 完整版

1. 创建预约时从登录态取得申请人，校验设备、时段和冲突，成功返回 201 和预约 ID。
2. 取消采用新增取消记录的方式，校验归属和当前状态，保留预约历史，重复取消避免再次产生副作用。
3. 查询“我的预约”按当前用户过滤。查某设备的预约按设备和日期过滤，普通用户只需看到占用时段。
4. 列表支持分页，时间重叠时返回 409，避免两个并发请求同时抢到同一时段。

```http
POST /api/reservations
{"deviceId":12,"start":"2026-12-28T09:00","end":"2026-12-28T10:00"}

POST /api/reservations/35/cancellations
GET /api/me/reservations?page=1&size=10
GET /api/devices/12/reservations?date=2026-12-28
```

## B02 前端传来的日期或状态后端接收失败，可能原因有哪些？

### 精简版

1. 对照字段名、传参位置和内容类型。
2. 日期查格式和时区，查询用 DateTimeFormat，JSON 用 JsonFormat。
3. 状态核对枚举、大小写与空值，按 400 提示复测。

### 完整版

1. 在 Network 对照请求和接口约定，确认字段名、Content-Type、查询串与请求体的位置。
2. 日期检查格式、时区和目标类型。查询参数用 DateTimeFormat，JSON 体看 Jackson 配置或 JsonFormat。
3. 状态核对是数字还是枚举名称、大小写和可选范围，留意空字符串与 null 的区别。
4. 从 400 的字段错误定位，按约定改正后分别测试正常值、空值和非法值。

```java
@RequestParam("start_date")
@DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate
// JSON DTO 的日期字段
@JsonFormat(pattern = "yyyy-MM-dd") LocalDate startDate;
```

## B03 查询结果某个字段总是 null，列名与属性名不一致，如何解决？

### 精简版

1. 先查原 SQL 有无值、重名或漏列。
2. 简单映射用 AS 别名或开启下划线转驼峰。
3. 复杂映射用 resultMap，再核对 VO 赋值。

### 完整版

1. 直接运行 SQL，确认目标列有值且包含在 SELECT 中，联表时检查是否存在同名列。
2. 简单情况用 AS 给列起与 Java 属性对应的别名，统一的下划线命名也可开启驼峰映射。
3. 复杂情况用 resultMap 指定列和属性，确认查询实际引用了该映射，再检查 VO 转换是否漏传。

```xml
<resultMap id="ticketMap" type="com.example.TicketVO">
  <id column="id" property="id"/>
  <result column="applicant_name" property="applicantName"/>
</resultMap>
<select id="findAll" resultMap="ticketMap">
  SELECT id, applicant_name FROM ticket
</select>
```

## B04 工单列表要显示申请人姓名和设备名，在循环里逐条查询有什么问题？如何改进？

### 精简版

1. 逐条查申请人和设备会产生 1+2N 次查询。
2. 用 LEFT JOIN 联表并起别名，或批量查 ID 再合并。
3. 验证 SQL 次数、分页总数和重复行。

### 完整版

1. 先查 N 条工单再逐条查申请人和设备，可能产生 1 + 2N 次查询，往返延迟会随页大小增长。
2. 多对一关系可一次联表并起别名返回 VO。允许关联记录缺失时用 LEFT JOIN 保留工单。
3. 也可先分页取工单，收集去重后的 ID，分两次批量查询并用 Map 合并。检查 SQL 次数、总数和列表是否重复。

```sql
SELECT t.id, u.name AS applicantName, d.name AS deviceName
FROM ticket t
LEFT JOIN users u ON u.id = t.applicant_id
LEFT JOIN device d ON d.id = t.device_id
ORDER BY t.id DESC LIMIT #{size} OFFSET #{offset}
```

## B05 列表接口有多个可选筛选条件并分页，写出参数设计和查询思路。

### 精简版

1. 接收范围、状态、关键词、日期和分页参数。
2. 校验范围授权和页大小，计算偏移。
3. 按需追加条件，列表和计数共用。
4. 按起班时间和 ID 排序，返回本页与总数。

### 完整版

1. G04 安排列表用 scope_id 指定范围，可选 status、keyword、start_date、end_date，page 默认 1，page_size 默认 20、最多 100。
2. 先验证范围授权、状态枚举、起止日期和分页边界，在 Service 计算 offset。
3. 授权范围始终参与查询。用动态 SQL 追加有值的条件，列表和 COUNT 复用同一组条件。
4. 按起班时间和安排 ID 稳定排序后分页，返回列表与总数，分别测无筛选、多条件和末页。

```http
GET /api/v1/analytics/assignments?scope_id=demo&status=PUBLISHED&start_date=2026-12-01&page=2&page_size=20
```

## B06 业务逻辑都写在了 Controller 里，你会如何重构？

### 精简版

1. 先用测试固定接口行为。
2. Controller 留收参校验，Service 接管权限、规则和事务。
3. SQL 归 Mapper，异常统一处理，回归正常与越权请求。

### 完整版

1. 先为现有接口补正常和异常用例，固定请求格式、响应字段和状态码。
2. Controller 只接收并校验参数，读取可信的当前用户，调用 Service。
3. Service 负责状态判断、权限、事务和编排，SQL 放进 Mapper，异常交给全局处理器。
4. 重构后检查同样请求的响应与数据库变化，验证越权和重复操作仍会被拒绝。

```java
@PostMapping("/tickets/{id}/approve")
public TicketVO approve(@PathVariable long id, Principal principal) {
    return ticketService.approve(id, principal.getName());
}
```

## B07 状态变更需要同时修改单据表并写日志表，日志写入失败会怎样？如何处理？

### 精简版

1. 分开提交会导致单据已改却缺日志。
2. 同一 Service 事务写两张表，检查影响行数。
3. 日志失败抛异常回滚，模拟失败并查两表验证。

### 完整版

1. 若两次写入分别提交，可能出现单据已改变、日志却缺失的情况，事后无法追溯。
2. 把更新单据和写业务日志放进同一个 Service 事务，使用同一事务管理器和支持事务的表。
3. 校验受影响行数，写入失败时抛出能触发回滚的异常，避免捕获后只打印。
4. 测试库模拟日志写入失败，再独立查询两张表，确认单据仍是原状态且没有新增日志。

```java
@Transactional(rollbackFor = Exception.class)
public void approve(long id, long actor) {
    checkPermission(actor, id);
    if (tickets.approvePending(id) != 1) throw new ConflictException();
    if (logs.insertApproval(id, actor) != 1) throw new IllegalStateException();
}
```

## B08 @Transactional 加了但回滚没有生效，可能的原因有哪些？

### 精简版

1. 查 Spring 代理，防手动 new 和同类自调用。
2. 查异常是否被吞，受检异常配 rollbackFor。
3. 核对数据源、表引擎和事务传播。
4. 故意触发异常，事务外查库。

### 完整版

1. 先确认对象由 Spring 管理、事务功能启用，调用是否从其他 Bean 经过代理进入。手动 new 或同类自调用常绕开代理。
2. 检查方法可否被代理，优先把事务放在对外的 public 实例方法上。确认异常抛出了事务边界。
3. 核对异常类型，默认受检异常不触发回滚。再查数据源、事务管理器、表引擎和是否另开独立事务或线程。
4. 用集成测试在第一条写操作后触发异常，在事务外查库验证，不能只凭接口报错判断已回滚。

```java
@Transactional(rollbackFor = IOException.class)
public void change() throws IOException {
    mapper.updateStatus();
    throw new IOException("回滚验证"); // 仅用于测试
}
```

## B09 已关闭的工单还能被再次审批吗？后端如何防止非法状态流转？

### 精简版

1. 已关闭是终态，禁止再审批。
2. 校验范围和权限，UPDATE 限定待审状态。
3. 影响一行才写日志，状态冲突返回 409。
4. 并发审批验证只能成功一次。

### 完整版

1. 已关闭是终态，审批只允许从待审批状态进入通过或拒绝。按钮隐藏只能改善体验。
2. 后端先校验审批人权限与单据范围，再将前置状态放进 UPDATE 条件，避免先查后改之间发生并发变化。
3. 受影响行数为 1 才写审批日志。为 0 时区分不存在和状态冲突，合法访问但状态已变返回 409。
4. 测试已关闭单据和两人同时审批，确认不会重复变更或产生多条成功日志。

```sql
UPDATE ticket SET status = 'APPROVED', reviewer_id = #{actor}
WHERE id = #{id} AND scope_id = #{authorizedScope} AND status = 'PENDING'
```

## B10 学生修改 URL 中的 ID 就能看到别人的单据，这是什么问题？后端如何防范？

### 精简版

1. 属于水平越权，漏查资源归属。
2. 从登录态取用户 ID，查询同时限定单据和申请人。
3. 无权返回 403 或统一隐藏为 404，用两个账号交叉验证。

### 完整版

1. 这是水平越权，后端只按资源 ID 查数据，漏掉了当前用户与目标对象的关系检查。
2. 从经过认证的会话中取得用户 ID，不能相信请求传来的 ownerId。
3. 把归属条件写入查询。审核人跨用户查询时，另行检查授予的范围和动作。
4. 用两个学生账号互测详情、列表、修改和下载，越权请求返回 403 或按统一策略隐藏资源返回 404，响应中不带他人数据。

```sql
SELECT id, status, title FROM ticket
WHERE id = #{id} AND applicant_id = #{currentUserId}
```

## B11 如何让只有审核人才能调用审批接口？在哪一层校验？

### 精简版

1. 入口先认证，未登录返回 401。
2. Service 核对当前节点、范围和 review.decide 授权。
3. 无权返回 403，有权再验状态并记操作者。
4. 用员工和不同节点审核人验证。

### 完整版

1. 入口先验证登录身份，没有有效凭据返回 401。再按权限而非前端传入的角色决定能否审批。
2. Service 根据实际审查节点取得范围，核对当前用户是否持有该节点有效的 review.decide 授权，无权返回 403。
3. 事务内复查当前状态并保存决定和操作者。前端隐藏无权按钮，后端直接调用也要拦截。
4. 验证员工、其他节点审核人和本节点审核人三种身份，只有最后一种能对待审节点提交有效决定。

```http
POST /api/v1/review-nodes/{id}/decisions
Authorization: Bearer <当前用户的令牌>
Idempotency-Key: <本次决定的唯一标识>
```

## B12 Token 过期后后端返回什么？前端应如何配合？

### 精简版

1. 令牌过期返回 401，停止业务处理。
2. 前端只清当前失效会话，合并登录跳转。
3. 保留站内回跳，写操作先核对结果。
4. 403 表示无权，不反复登录。

### 完整版

1. 服务端验证有效期，过期时停止处理并返回 HTTP 401，提供稳定的认证错误码，不回显原令牌。
2. 前端统一拦截当前会话的 401，清凭据和私有缓存，引导重新登录，保留合法站内回跳地址。
3. 合并并发的登录跳转，登录请求本身避免循环。重新登录后可重查列表，写请求先确认上次结果。
4. 用过期凭据和有效但无权的凭据分别测试，后者返回 403，应提示权限不足。

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer error="invalid_token"
```

## B13 线上某接口返回 500，你的排查顺序是什么？

### 精简版

1. 记时间、接口、脱敏参数和请求编号。
2. 按编号查异常链和业务代码行。
3. 核对 SQL、依赖、配置和近期变更。
4. 修复或回退后复测并观察 500 率。

### 完整版

1. 记下发生时间、接口、HTTP 方法、脱敏入参、版本和请求关联编号，确认是单个请求还是整类请求失败。
2. 按 X-Correlation-Id 关联访问日志和应用日志，从异常链找到首个相关业务栈帧与根因。
3. 按证据排查空值、SQL 映射、约束、数据库连接或下游超时，结合最近变更在测试环境复现。
4. 修复或回退后用相同条件复测并验证数据库结果，观察 500 率。线上写请求先核对结果，避免重复提交。

```text
请求编号 → 后端异常链 → Service / Mapper 行号 → 数据与配置 → 回归验证
```

## B14 Spring Boot 项目启动失败，你会按什么顺序看日志、查原因？

### 精简版

1. 从启动摘要和最内层异常找根因。
2. 查端口占用、Bean 注入和 Mapper 扫描。
3. 核对生效配置、数据库连接与迁移。
4. 重启后测健康接口和实际查询。

### 完整版

1. 先读启动失败摘要、异常链最内层原因和首个业务代码位置，区分配置、Bean 创建、端口和数据库问题。
2. 端口占用查监听进程，Bean 创建失败沿依赖链核对扫描包、注入对象和 Mapper 注册。
3. 数据源错误看生效的 profile、环境变量、驱动、连通性和迁移版本，不打印密码。
4. 修复后确认启动完成和端口监听，再访问健康接口及一个实际查询。下例假设应用在本机 8080 运行。

```powershell
Get-NetTCPConnection -LocalPort 8080 -State Listen
Invoke-RestMethod http://localhost:8080/api/v1/health
```

## B15 新环境如何初始化数据库？如何避免把测试数据带到正式环境？

### 精简版

1. 确认目标库、权限，已有数据先备份。
2. 用 Flyway 按版本迁移表结构。
3. 必要字典与演示数据分开，正式环境关闭演示初始化。
4. 核对迁移、样本和接口。

### 完整版

1. 确认目标环境、库名、字符集和账号权限，已有数据先备份，初始化前先比对数据库版本。
2. 在空库按顺序运行版本化迁移，例如 G04 用 Flyway 管理表结构和索引，记录执行版本。
3. 区分必要字典和演示样本。演示账号和模拟业务数据只在指定测试环境加载，正式配置显式关闭演示初始化。
4. 核对迁移历史、关键表、约束和初始账号，检查没有演示数据，再用受控账号验证接口。

```sql
SELECT version, description, success
FROM flyway_schema_history ORDER BY installed_rank DESC;
```

## B16 画出本组主流程的状态流转，说明每个状态由谁触发。

### 精简版

1. 维护者采纳需求，排班员生成草案，系统校验。
2. 选定后逐节点审查，拒绝须原节点有权者解除。
3. 管理员触发发布，重验后才写正式班表。
4. 执行人员登记实绩，核销人员确认全部片段。

### 完整版

1. G04 首次发布时，需求维护者创建需求单并采纳修订。排班员生成或手工编制草案，系统校验，硬冲突需修订重验。
2. 有选定权限的人选定有效草案并提交，审核员逐节点确认或拒绝。改版保留拒绝，须原节点有权者显式解除。
3. 审查就绪后，有发布权的管理员触发发布，系统重验版本与人员占用，事务提交后员工才能看到正式班次。
4. 执行人员开工复核并登记实绩，核销人员确认全部有效片段。追加未核销片段时退回已执行，保留历史。

```text
需求单 DRAFT → ACTIVE
草案 DRAFT → VALID → SELECTED（INVALID → 修订重验）
变更事项 UNDER_REVIEW → 审查 READY → 发布 APPLIED
          └─ 拒绝 → BLOCKED_BY_REJECTION → 明确解除后重查
正式安排 PUBLISHED → EXECUTED → RECONCILED
```
