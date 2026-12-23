import type { CodeLang } from '../../../components/ui';

export interface Snippet { id: string; label: string; lang: CodeLang; v4: string; v7: string }

/** How to mint the same identifiers in code. Standard library first; a package only where there is no native call. */
export const SNIPPETS: Snippet[] = [
  { id: 'js', label: 'JavaScript', lang: 'javascript', v4: `const id = crypto.randomUUID();`, v7: `// npm install uuid\nimport { v7 as uuidv7 } from 'uuid';\n\nconst id = uuidv7();` },
  { id: 'python', label: 'Python', lang: 'python', v4: `import uuid\n\nid = uuid.uuid4()`, v7: `# Python 3.14 or later\nimport uuid\n\nid = uuid.uuid7()` },
  { id: 'java', label: 'Java', lang: 'javascript', v4: `import java.util.UUID;\n\nUUID id = UUID.randomUUID();`, v7: `// com.github.f4b6a3:uuid-creator\nimport com.github.f4b6a3.uuid.UuidCreator;\n\nUUID id = UuidCreator.getTimeOrderedEpoch();` },
  { id: 'csharp', label: 'C#', lang: 'javascript', v4: `var id = Guid.NewGuid();`, v7: `// .NET 9 or later\nvar id = Guid.CreateVersion7();` },
  { id: 'php', label: 'PHP', lang: 'javascript', v4: `// composer require ramsey/uuid\nuse Ramsey\\Uuid\\Uuid;\n\n$id = Uuid::uuid4()->toString();`, v7: `// composer require ramsey/uuid\nuse Ramsey\\Uuid\\Uuid;\n\n$id = Uuid::uuid7()->toString();` },
  { id: 'go', label: 'Go', lang: 'javascript', v4: `import "github.com/google/uuid"\n\nid := uuid.New()`, v7: `import "github.com/google/uuid"\n\nid, err := uuid.NewV7()` },
  { id: 'rust', label: 'Rust', lang: 'javascript', v4: `// uuid = { version = "1", features = ["v4"] }\nuse uuid::Uuid;\n\nlet id = Uuid::new_v4();`, v7: `// uuid = { version = "1", features = ["v7"] }\nuse uuid::Uuid;\n\nlet id = Uuid::now_v7();` },
  { id: 'ruby', label: 'Ruby', lang: 'python', v4: `require "securerandom"\n\nid = SecureRandom.uuid`, v7: `# Ruby 3.3 or later\nrequire "securerandom"\n\nid = SecureRandom.uuid_v7` },
  { id: 'postgres', label: 'PostgreSQL', lang: 'sql', v4: `CREATE TABLE orders (\n  id uuid PRIMARY KEY DEFAULT gen_random_uuid()\n);`, v7: `-- PostgreSQL 18 or later\nCREATE TABLE orders (\n  id uuid PRIMARY KEY DEFAULT uuidv7()\n);` },
  { id: 'mysql', label: 'MySQL', lang: 'sql', v4: `-- UUID() returns a version 1; build a v4 in your application\nCREATE TABLE orders (\n  id BINARY(16) PRIMARY KEY DEFAULT (UUID_TO_BIN(UUID()))\n);`, v7: `-- No native v7: generate it in your application and store 16 bytes\nCREATE TABLE orders (\n  id BINARY(16) PRIMARY KEY\n);` },
  { id: 'sqlserver', label: 'SQL Server', lang: 'sql', v4: `SELECT NEWID();`, v7: `-- Sequential alternative inside SQL Server\nCREATE TABLE orders (\n  id uniqueidentifier PRIMARY KEY DEFAULT NEWSEQUENTIALID()\n);` },
  { id: 'bash', label: 'Bash', lang: 'bash', v4: `uuidgen --random`, v7: `# util-linux 2.41 or later\nuuidgen --time-v7` },
];
