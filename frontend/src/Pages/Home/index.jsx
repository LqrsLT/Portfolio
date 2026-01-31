import Box from '../../Components/IndexBox/Box'
import Contact from '../../Components/Contact/Contact'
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
                        <div className="logo-text-container">
                            <Typing id={"logo-text"} text={"Lars Tokkie"} />
                        </div>
                        <h2 className="subtitle">Software Engineer</h2>
                    </div>
                </section>
                <section className="about">
                    <p className="intro">{aboutData.intro}</p>
                    <div className="skills">
                        <h3>Programeer Talen</h3>
                        <div className="skill-items">
                            {
                                aboutData.skills.map((item, i) => {
                                    return <span key={i}>{item}</span>
                                })
                            }
                        </div>
                    </div>
                </section>
                <Contact aboutData={aboutData}/>
            </section>
            <section className="right">
                <Box data={boxesData}/>
                <Contact aboutData={aboutData}/>
            </section>
        </section>
    )
}


// Simulated backend data
const aboutData = {
    intro: "Student Technische Informatica met een passie voor low-level programmeren. Momenteel bezig met een stage bij Digitect waar ik werk aan Java-tools voor data verwerking. In mijn vrije tijd bouw ik graag aan projecten met Rust, C++ en hardware integratie.",
    skills: ["C++", "Rust", "GO", "Python", "Java",, "HTML & CSS", "JavaScript", "React", "SQL", "NoSQL", "Bach/Shell"],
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