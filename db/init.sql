-- ============================================================
-- Portfolio website database schema
-- ============================================================

-- About / profile info shown on the home page
CREATE TABLE IF NOT EXISTS about (
    id          SERIAL PRIMARY KEY,
    intro       TEXT NOT NULL,
    email       VARCHAR(255) NOT NULL
);

-- Skills listed on the home page
CREATE TABLE IF NOT EXISTS skills (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

-- Projects shown on home (boxes) and project page
CREATE TABLE IF NOT EXISTS projects (
    id                  SERIAL PRIMARY KEY,
    slug                VARCHAR(100) NOT NULL UNIQUE,
    start_year          INT,
    end_year            INT,
    title               VARCHAR(255) NOT NULL,
    explain_text        TEXT,
    short_description   TEXT,
    long_description    TEXT,
    image_path          VARCHAR(512) DEFAULT '',
    alt_image           VARCHAR(255) DEFAULT '',
    sort_order          INT NOT NULL DEFAULT 0
);

-- Languages / tags per project
CREATE TABLE IF NOT EXISTS project_languages (
    id          SERIAL PRIMARY KEY,
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL
);

-- External links per project
CREATE TABLE IF NOT EXISTS project_links (
    id          SERIAL PRIMARY KEY,
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    link_type   VARCHAR(20) NOT NULL DEFAULT 'link',   -- 'link' or 'github'
    label       VARCHAR(255) NOT NULL,
    url         VARCHAR(512) NOT NULL
);

-- Resume data
CREATE TABLE IF NOT EXISTS resume_contact (
    id          SERIAL PRIMARY KEY,
    email       VARCHAR(255) NOT NULL,
    location    VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_languages (
    id              SERIAL PRIMARY KEY,
    contact_id      INT NOT NULL REFERENCES resume_contact(id) ON DELETE CASCADE,
    language        VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_profile (
    id      SERIAL PRIMARY KEY,
    text    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_experience (
    id          SERIAL PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    company     VARCHAR(255) NOT NULL,
    start_year  VARCHAR(20) NOT NULL,
    end_year    VARCHAR(20) NOT NULL,
    description TEXT NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_experience_bullets (
    id              SERIAL PRIMARY KEY,
    experience_id   INT NOT NULL REFERENCES resume_experience(id) ON DELETE CASCADE,
    bullet          TEXT NOT NULL,
    sort_order      INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_education (
    id          SERIAL PRIMARY KEY,
    degree      VARCHAR(255) NOT NULL,
    school      VARCHAR(255) NOT NULL,
    start_year  VARCHAR(20) NOT NULL,
    end_year    VARCHAR(20) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_expertise (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_references (
    id      SERIAL PRIMARY KEY,
    name    VARCHAR(255) NOT NULL,
    title   VARCHAR(255) NOT NULL
);

-- ============================================================
-- Seed data
-- ============================================================

-- About
INSERT INTO about (intro, email) VALUES
('Student Technische Informatica met een passie voor low-level programmeren. Momenteel bezig met een stage bij Digitect waar ik werk aan Java-tools voor data verwerking. In mijn vrije tijd bouw ik graag aan projecten met Rust, C++ en hardware integratie.',
 'Contact@LarsTokkie.com');

-- Skills
INSERT INTO skills (name, sort_order) VALUES
('C++', 1), ('Rust', 2), ('GO', 3), ('Python', 4), ('Java', 5),
('HTML & CSS', 6), ('JavaScript', 7), ('React', 8), ('SQL', 9),
('NoSQL', 10), ('Bash/Shell', 11);

-- Projects
INSERT INTO projects (id, slug, start_year, end_year, title, explain_text, short_description, long_description, image_path, alt_image, sort_order) VALUES
(0, 'digitect', 2025, 2026, 'Digitect',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.',
 'Working at digitect Working at digitect Working at digitect  Working at digitect  Working at digitect',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?',
 '', 'test', 0),
(1, 'project-alpha', 2025, 2026, 'Project Alpha',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.',
 'Working at digitect',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?',
 '', 'test', 1),
(2, 'project-beta', 2025, 2026, 'Project Beta',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.',
 'Working at digitect',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?',
 '', 'test', 2),
(3, 'project-gamma', 2025, 2026, 'Project Gamma',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.',
 'Working at digitect',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?',
 '', 'test', 3),
(4, 'project-delta', 2025, 2026, 'Project Delta',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.',
 'Working at digitect',
 'Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?',
 '', 'test', 4);

SELECT setval('projects_id_seq', (SELECT MAX(id) FROM projects) + 1);

-- Project languages
INSERT INTO project_languages (project_id, name) VALUES
(0, 'C++'), (0, 'Rust'),
(1, 'C++'), (1, 'Rust'),
(2, 'Go'), (2, 'Python'),
(3, 'Java'), (3, 'React'),
(4, 'Rust'), (4, 'C++');

-- Project links
INSERT INTO project_links (project_id, link_type, label, url) VALUES
(0, 'link',   'test',  'https://test.com'),
(0, 'link',   'test2', 'https://test2.com'),
(0, 'github', 'test',  'https://test.com'),
(1, 'link',   'test',  'https://test.com'),
(1, 'link',   'test2', 'https://test2.com'),
(1, 'github', 'test',  'https://test.com'),
(2, 'link',   'test',  'https://test.com'),
(2, 'github', 'test',  'https://test.com'),
(3, 'link',   'test',  'https://test.com'),
(3, 'github', 'test',  'https://test.com'),
(4, 'link',   'test',  'https://test.com'),
(4, 'github', 'test',  'https://test.com');

-- Resume contact
INSERT INTO resume_contact (id, email, location) VALUES
(1, 'Contact@LarsTokkie.nl', 'Zuid-Holland, Nederland');

INSERT INTO resume_languages (contact_id, language) VALUES
(1, 'Nederlands (Moedertaal)'),
(1, 'Engels (Vloeiend)');

-- Resume profile
INSERT INTO resume_profile (text) VALUES
('Enthousiaste en oplossingsgerichte programmeur met een passie voor zowel low-level talen zoals C++ en Rust als het integreren van software met hardware. Ervaren in het ontwikkelen van efficiënte oplossingen voor uiteenlopende uitdagingen — van eenvoudige, repetitieve processen tot complexe problemen die een doordachte aanpak vereisen.');

-- Resume experience
INSERT INTO resume_experience (id, title, company, start_year, end_year, description, sort_order) VALUES
(1, 'Stage Software Ontwikkelaar', 'Digitect', '2024', 'heden',
 'Stage bij Digitect met focus op Java-ontwikkeling. Betrokken bij het maken van tools voor het omzetten van YAML-bestanden naar Java-klassen.', 0);

INSERT INTO resume_experience_bullets (experience_id, bullet, sort_order) VALUES
(1, 'Tools ontwikkeld voor het verwerken van YAML naar Java code', 0),
(1, 'Processen geautomatiseerd om data efficiënter te verwerken', 1),
(1, 'Samengewerkt aan enterprise-level Java-applicaties', 2);

-- Resume education
INSERT INTO resume_education (degree, school, start_year, end_year, sort_order) VALUES
('HBO ICT Technische Informatica', 'Hogeschool Utrecht', '2023', '2027', 0),
('HAVO Technasium', 'Groene Hart Lyceum, Alphen aan den Rijn', '2018', '2023', 1);

-- Resume expertise
INSERT INTO resume_expertise (name, sort_order) VALUES
('C++', 0), ('Go', 1), ('Web Development', 2);

-- Resume references
INSERT INTO resume_references (name, title) VALUES
('Marcel Grauwen', 'Eigenaar Digitect'),
('Thomas Nieboer', 'Product Owner');
