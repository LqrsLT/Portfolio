import { useState, useEffect } from 'react'
import Box from '../../Components/IndexBox/Box'
import Contact from '../../Components/Contact/Contact'
import Navbar from '../../Components/Navbar/Navbar'
import Typing from '../../Components/Typing/Typing'
import './index.css'



export default function App() {
    const [aboutData, setAboutData] = useState(null);
    const [boxesData, setBoxesData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            fetch('/api/about').then(r => r.json()),
            fetch('/api/projects').then(r => r.json())
        ])
            .then(([about, projects]) => {
                setAboutData({
                    intro: about.intro,
                    skills: about.skills,
                    contact: { email: about.email }
                });
                setBoxesData(projects);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch data:', err);
                setLoading(false);
            });
    }, []);

    if (loading || !aboutData) {
        return (
            <section className="index">
                <Navbar />
                <p style={{ textAlign: 'center', marginTop: '2rem' }}>Loading...</p>
            </section>
        );
    }

    return (
        <section className="index">
            <Navbar />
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
                <Contact aboutData={aboutData} />
            </section>
            <section className="right">
                <Box data={boxesData} />
                <Contact aboutData={aboutData} />
            </section>
        </section>
    )
}