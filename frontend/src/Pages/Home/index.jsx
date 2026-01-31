import Box from '../../Components/IndexBox/Box'
import Navbar from '../../Components/Navbar/Navbar'
import Typing from '../../Components/Typing/Typing'
import './index.css'



export default function App() {
    return (
        <section className="index">
            <Navbar/>
            <section className="left">
                <section className="me">
                    <div className="text_container">
                        <Typing id={"logo-text"} text={"Lars Tokkie"} />
                        <h2 className="subtitle">Software Engineer</h2>
                    </div>
                </section>
                <section className="about">
                    <p className="intro">{aboutData.intro}</p>
                    <div className="skills">
                        <h3>Technische Vaardigheden</h3>
                        {aboutData.skills.map((cat, i) => (
                            <div className="skill-category" key={i}>
                                <h4>{cat.category}</h4>
                                <div className="skill-items">
                                    {cat.items.map((item, j) => (
                                        <span key={j}>{item}</span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
                  <section className="contact">
                    <div className="mail">
                        <a href={`mailto:${aboutData.contact.email}`}>
                            <h2>Neem contact op via</h2>
                            <h2 id="adres">
                                <wbr />Contact<wbr />@<wbr />LarsTokkie<wbr />.<wbr />com
                            </h2>
                        </a>
                    </div>
                </section>
            </section>
            <section className="right">
                <Box data={boxesData}/>
            </section>
        </section>
    )
}


// Simulated backend data
const aboutData = {
    intro: "Student Technische Informatica met een passie voor low-level programmeren. Momenteel bezig met een stage bij Digitect waar ik werk aan Java-tools voor data verwerking. In mijn vrije tijd bouw ik graag aan projecten met Rust, C++ en hardware integratie.",
    skills: [
        {
            category: "Programmeren",
            items: ["C++", "Rust", "GO", "Python", "Java", "HTML & CSS", "JavaScript", "SQL", "Bach/Shell"]
        },
        {
            category: "Testing & Kwaliteit",
            items: ["Unit Testing", "Integration Testing", "Performance Testing"]
        },
        {
            category: "Tools",
            items: ["Git", "VS Code", "Docker", "Fusion360"]
        },
        {
            category: "Methodologie & Design",
            items: ["Agile/Scrum", "UML", "ERD", "Datamodellering", "DRY", "Design Patterns", "System Architecture"]
        }
    ],
    contact: {
        email: "Contact@LarsTokkie.com"
    }
}

const boxesData = [
    {
        item:0,
        start: 2025,
        end: 2026,
        title: "Digitect",
        explain: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.",
        languages: ["C--", "R"]
    },
    {
        item:1,
        start: 2025,
        end: 2026,
        title: "Digitect",
        explain: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.",
        languages: ["C--", "R"]
    },
    {
        item:2,
        start: 2025,
        end: 2026,
        title: "Digitect",
        explain: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.",
        languages: ["C--", "R"]
    },
    {
        item:3,
        start: 2025,
        end: 2026,
        title: "Digitect",
        explain: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.",
        languages: ["C--", "R"]
    },
    {
        item:4,
        start: 2025,
        end: 2026,
        title: "Digitect",
        explain: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur.",
        languages: ["C--", "R"]
    },
]