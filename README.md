# Практична робота № 7

**Тема:** Реалізація операцій CRUD засобами TypeORM та PostgreSQL

**Виконав:** Дурицький М.М., група КН-43

**Варіант:** 6 — будівельні матеріали, сутність `MaterialEntity`, ресурс `/materials`

## Мета роботи

- інтегрувати PostgreSQL у серверний застосунок NestJS за допомогою Docker Compose;
- налаштувати об'єктно-реляційне відображення через `TypeORM`;
- описати сутність `MaterialEntity` з точними типами колонок PostgreSQL;
- замінити тимчасове in-memory сховище на репозиторій `Repository<MaterialEntity>`;
- реалізувати повний набір операцій CRUD та перевірити збереження даних після перезапуску застосунку.

## Обсяг виконаної роботи

| Рівень | Зміст | Статус |
|---|---|---|
| **Рівень 1** | Docker Compose, підключення TypeORM, сутність `MaterialEntity`, автогенерація схеми | ✅ виконано |
| **Рівень 2** | Персистентний CRUD через `Repository`, перевірка збереження після перезапуску | ✅ виконано |
| **Рівень 3** | Пагінація, фільтрація, Soft Delete | не входив в обсяг завдання |

## Середовище

- Windows 11, PowerShell
- Node.js v22.23.3, npm
- NestJS 12 (ESM)
- TypeORM 1.1.3, `@nestjs/typeorm` 12.0.3, драйвер `pg` 8.23.1
- PostgreSQL 16 (`postgres:16-alpine`) у Docker
- Docker Compose v2
- Visual Studio Code + REST Client (`requests.http`)

## Структура проєкту

```
online-store-7/
├── docker-compose.yml                  — контейнер PostgreSQL
├── requests.http                       — сценарії перевірки CRUD
├── README.md                           — звіт
├── screenshots/                        — скриншоти роботи програми
└── src/
    ├── app.module.ts                   — TypeOrmModule.forRoot()
    ├── common/
    │   └── decimal.transformer.ts      — перетворення decimal → number
    └── materials/
        ├── entities/material.entity.ts — сутність MaterialEntity
        ├── dto/
        │   ├── create-material.dto.ts
        │   └── update-material.dto.ts
        ├── materials.service.ts        — CRUD через Repository
        ├── materials.controller.ts     — REST-маршрути
        └── materials.module.ts         — TypeOrmModule.forFeature()
```

## Запуск

```powershell
# 1. Підняти PostgreSQL
docker compose up -d
docker compose ps

# 2. Встановити залежності
npm install --legacy-peer-deps

# 3. Запустити застосунок
npm run start:dev
```

Сервер доступний на `http://localhost:3000`, запити — у файлі `requests.http`.

> Якщо порт `5432` уже зайнятий іншим екземпляром PostgreSQL, зупиніть відповідну службу Windows або змініть мапінг портів у `docker-compose.yml`.

---

## Рівень 1. Docker Compose, TypeORM та модель Entity

### 1.1. Конфігурація PostgreSQL

`docker-compose.yml` (без застарілої директиви `version`):

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: nest_store_db
    restart: unless-stopped
    environment:
      POSTGRES_USER: nest_user
      POSTGRES_PASSWORD: nest_password
      POSTGRES_DB: store_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U nest_user -d store_db"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:
```

Контейнер запускається командою `docker compose up -d`; статус перевіряється через `docker compose ps` (стан `healthy`).

### 1.2. Підключення TypeORM

`src/app.module.ts`:

```ts
TypeOrmModule.forRoot({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'nest_user',
  password: process.env.DB_PASSWORD ?? 'nest_password',
  database: process.env.DB_NAME ?? 'store_db',
  autoLoadEntities: true, // сутності підхоплюються з forFeature() у модулях
  synchronize: true, // автостворення таблиць: лише для розробки
  logging: ['schema', 'error', 'warn'], // показує DDL (CREATE TABLE) у консолі
}),
```

Параметри підключення винесені в змінні середовища з дефолтними значеннями, тому проєкт запускається локально без додаткового `.env`.

### 1.3. Сутність `MaterialEntity`

Відповідно до варіанта 6 використано такі типи колонок:

| Поле | Тип PostgreSQL | Призначення |
|---|---|---|
| `id` | `uuid` | первинний ключ, автогенерація |
| `title` | `varchar(150)` | назва матеріалу |
| `price` | `decimal(10,2)` | ціна |
| `unitOfMeasure` | `enum('kg','m2','m3')` | одиниця виміру |
| `weightPerUnitKg` | `decimal(8,2)` | вага одиниці |
| `isHeavyCargo` | `boolean` | ознака великовагового вантажу |
| `createdAt` | `timestamp with time zone` | дата створення |
| `updatedAt` | `timestamp with time zone` | дата оновлення |

```ts
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer.js';

// Варіант 6: будівельні матеріали
export const UnitOfMeasures = { Kg: 'kg', M2: 'm2', M3: 'm3' } as const;
export type UnitOfMeasure = (typeof UnitOfMeasures)[keyof typeof UnitOfMeasures];

@Entity('materials')
export class MaterialEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'varchar', length: 120, unique: true })
  slug: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  price: number;

  @Column({ type: 'enum', enum: Object.values(UnitOfMeasures) })
  unitOfMeasure: UnitOfMeasure;

  @Column({ type: 'decimal', precision: 8, scale: 2, transformer: decimalTransformer })
  weightPerUnitKg: number;

  @Column({ type: 'boolean', default: false })
  isHeavyCargo: boolean;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;
}
```

Поле `slug` збережене з попередніх робіт: воно використовується під час оформлення замовлень (`OrdersService`) і не входить до переліку колонок варіанта.

Сутність зареєстрована у функціональному модулі:

```ts
@Module({
  imports: [TypeOrmModule.forFeature([MaterialEntity]), SharedModule],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService],
})
export class MaterialsModule {}
```

### 1.4. Автогенерація схеми

Після `npm run start:dev` TypeORM встановлює з'єднання з PostgreSQL 16 та виконує DDL:

```text
creating a new table: public.materials
[Nest] ... [RouterExplorer] Mapped {/materials, GET} route
[Nest] ... [RouterExplorer] Mapped {/materials/:id, GET} route
[Nest] ... [RouterExplorer] Mapped {/materials, POST} route
[Nest] ... [RouterExplorer] Mapped {/materials/:id, PATCH} route
[Nest] ... [RouterExplorer] Mapped {/materials/:id, DELETE} route
[Nest] ... [NestApplication] Nest application successfully started
```

![Запуск застосунку та створення таблиці](screenshots/p7_01_startup.jpg)

Фактична структура таблиці в PostgreSQL:

```text
                                    Table "public.materials"
     Column      |            Type             | Nullable |      Default
-----------------+-----------------------------+----------+-------------------
 id              | uuid                        | not null | uuid_generate_v4()
 title           | character varying(150)      | not null |
 slug            | character varying(120)      | not null |
 price           | numeric(10,2)               | not null |
 unitOfMeasure   | materials_unitofmeasure_enum| not null |
 weightPerUnitKg | numeric(8,2)                | not null |
 isHeavyCargo    | boolean                     | not null | false
 createdAt       | timestamp with time zone    | not null | now()
 updatedAt       | timestamp with time zone    | not null | now()
Indexes:
    "PK_..." PRIMARY KEY, btree (id)
    "UQ_..." UNIQUE CONSTRAINT, btree (slug)
```

---

## Рівень 2. Персистентний CRUD через Repository

### 2.1. Впровадження репозиторію

```ts
@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(MaterialEntity)
    private readonly repository: Repository<MaterialEntity>,
    private readonly slugService: SlugService,
  ) {}
```

`TypeOrmModule.forFeature([MaterialEntity])` реєструє провайдер `Repository<MaterialEntity>`, який NestJS передає в конструктор через `@InjectRepository()`.

### 2.2. Операції CRUD

```ts
async findAll(): Promise<MaterialEntity[]> {
  // Сортування за датою створення: найновіші записи — першими
  return this.repository.find({ order: { createdAt: 'DESC' } });
}

async findOne(id: string): Promise<MaterialEntity> {
  const item = await this.repository.findOneBy({ id });
  if (!item) {
    throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
  }
  return item;
}

async create(dto: CreateMaterialDto): Promise<MaterialEntity> {
  // create() лише будує об'єкт у пам'яті, а save() виконує INSERT
  const item = this.repository.create({
    title: dto.title,
    price: dto.price,
    unitOfMeasure: dto.unitOfMeasure,
    weightPerUnitKg: dto.weightPerUnitKg,
    isHeavyCargo: dto.isHeavyCargo,
    slug: this.slugService.generateSlug(dto.title),
  });
  return this.repository.save(item);
}

async update(id: string, dto: UpdateMaterialDto): Promise<MaterialEntity> {
  const item = await this.findOne(id);
  this.repository.merge(item, dto);

  // slug залежить від title, тому перегенеровуємо його лише коли назва змінилася
  if (dto.title !== undefined) {
    item.slug = this.slugService.generateSlug(dto.title);
  }

  return this.repository.save(item);
}

async remove(id: string): Promise<void> {
  // Спершу перевіряємо існування, щоб повернути 404 для невідомого ID
  await this.findOne(id);
  await this.repository.delete(id);
}
```

### 2.3. REST-маршрути

| Метод | Маршрут | Дія | Код успіху |
|---|---|---|---|
| `GET` | `/materials` | отримати всі записи (сортування `createdAt DESC`) | `200 OK` |
| `GET` | `/materials/:id` | отримати один запис за UUID | `200 OK` |
| `POST` | `/materials` | створити запис | `201 Created` |
| `PATCH` | `/materials/:id` | оновити запис | `200 OK` |
| `DELETE` | `/materials/:id` | видалити запис | `204 No Content` |

Некоректний UUID обробляється `ParseUUIDPipe` (`400 Bad Request`), відсутній запис — `NotFoundException` (`404 Not Found`).

### 2.4. Результати перевірки

Створено 5 сутностей через `POST /materials`. Кожна відповідь містить згенерований UUID та заповнені `createdAt` / `updatedAt`:

![Створення сутностей](screenshots/p7_02_create.jpg)

`GET /materials` повертає 5 записів у порядку спадання дати створення:

![Список сутностей](screenshots/p7_03_list.jpg)

Оновлення ціни цементу з `9.5` до `10.25` через `PATCH`:

![Оновлення сутності](screenshots/p7_04_update.jpg)

Видалення запису повертає `204 No Content`, а повторний `GET` цього ID — `404 Not Found`:

![Видалення та 404](screenshots/p7_05_delete.jpg)

Підсумкові результати:

| Сценарій | Запит | Результат |
|---|---|---|
| Створення 5 записів | `POST /materials` × 5 | `201 Created`, 5 UUID |
| Читання всіх | `GET /materials` | `200 OK`, 5 записів, `createdAt DESC` |
| Читання одного | `GET /materials/:id` | `200 OK`, дані цементу |
| Оновлення | `PATCH /materials/:id` | `200 OK`, `price = 10.25`, `updatedAt` змінився |
| Видалення | `DELETE /materials/:id` | `204 No Content` |
| Повторне читання видаленого | `GET /materials/:id` | `404 Not Found` |
| Список після видалення | `GET /materials` | `200 OK`, 4 записи |

### 2.5. Збереження даних після перезапуску

Процес NestJS було повністю зупинено та запущено повторно. Кількість записів до і після перезапуску — `4`, тобто дані збережені не в пам'яті процесу, а в PostgreSQL:

![Збереження даних після перезапуску](screenshots/p7_06_persist.jpg)

---

## Відповіді на контрольні питання

1. **Що таке ORM?** ORM (Object-Relational Mapping) — прошарок, що відображає класи та їхні поля на таблиці й колонки реляційної БД. TypeORM дає типізацію, автогенерацію SQL, міграції та зменшує кількість шаблонного коду, але поступається чистим SQL у прозорості складних запитів і може створювати неефективний SQL за необережного використання.

2. **Чому `synchronize: true` лише для розробки?** TypeORM автоматично змінює схему під поточні сутності. У production це може призвести до непередбачуваних `ALTER`/`DROP`, втрати даних і зупинки сервісу. Для production використовують міграції з контрольованим застосуванням.

3. **`increment` vs `UUID`.** Автоінкремент простий і компактний, але розкриває кількість записів і ускладнює генерацію ID в розподілених системах. UUID унікальний глобально, його можна згенерувати на клієнті чи в будь-якому вузлі без координації, він не розкриває послідовність створення; недолік — більший розмір і менш зручне індексування.

4. **Методи `Repository<T>`.** Вибірка — `find`, `findOne`, `findOneBy`, `findAndCount`; збереження — `save`, `insert`; оновлення — `update`, `save`, `merge`; видалення — `delete`, `remove`, `softDelete`.

5. **`delete()` vs `remove()`.** `delete()` приймає умову або ID і виконує `DELETE` без завантаження сутності та без каскадних хуків. `remove()` приймає екземпляр, завантажує його стан і виконує видалення з урахуванням каскадів, слухачів подій і `softDelete`, тому повільніший, але безпечніший для складної логіки.

6. **Soft Delete.** За наявності `@DeleteDateColumn()` виклик `softDelete()` записує дату в `deletedAt`, не видаляючи рядок фізично. `find()` автоматично виключає такі записи, а `withDeleted()` дозволяє їх побачити. Це зберігає аудиторський слід і дає змогу відновити дані через `restore()`.

7. **Пагінація `skip`/`take`.** `take` обмежує кількість рядків, `skip` пропускає попередні. Для сторінки `page` і розміру `limit`: `skip = (page - 1) * limit`, `take = limit`. Наприклад, для `page = 3`, `limit = 10`: `skip = 20`.

8. **`findAndCount()`.** Повертає одразу `[items, total]` в одному запиті з тими самими умовами, що й вибірка, тому метадані пагінації (`total`, `totalPages`) узгоджені з даними. Окремі `find()` і `count()` виконують два запити й можуть дати неузгоджений результат за паралельних змін.

## Висновок

У роботі налаштовано PostgreSQL у Docker Compose, підключено TypeORM до NestJS, описано сутність `MaterialEntity` з типами колонок варіанта 6 та реалізовано повний CRUD через `Repository<MaterialEntity>`. Перевірено створення, читання, оновлення й видалення записів, обробку `404` та збереження даних після повного перезапуску застосунку.
