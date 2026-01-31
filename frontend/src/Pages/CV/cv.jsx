import Navbar from '../../Components/Navbar/Navbar'
import './cv.css'

export default function App() {
    return <>
        <Navbar />
        <div className="resume-content">
            <section className="resume-sidebar">
                <div className="me">
                    <h1 className="name">Lars Tokkie</h1>
                    <p className="job-title">Software Engineer</p>
                </div>

                <img src="" alt="IMG" className="resume-image" />

                <section className="contact">
                    <div className="email">
                        <i className="fa fa-envelope-o"></i>
                        <div>
                            <h1>E-MAIL:</h1>
                            <p>Contact@LarsTokkie.com</p>
                        </div>
                    </div>

                    <div className="adress">
                        <i className="fa fa-map-marker"></i>
                        <div>
                            <h1>ADRES:</h1>
                            <p>{resumeData.contact.location}</p>
                        </div>
                    </div>

                    <div className="resume-languages">
                        <i className="fa fa-language"></i>
                        <div>
                            <h1>TALEN:</h1>
                            {resumeData.contact.languages.map((lang, i) => (
                                <p key={i}>{lang}</p>
                            ))}
                        </div>
                    </div>
                </section>
            </section>

            <div className="resume-line-phone" ></div>

            <section className="middle">
                <div className="statement">
                    <h1>Profiel</h1>
                    <p>{resumeData.profile}</p>
                </div>

                <div className="resume-line"></div>

                <div className="exp">
                    {resumeData.experience.map((job, index) => (
                        <div className="job" key={index}>
                            <h1 className='job-title'>{job.title}</h1>
                            <div className="company">
                                <h1>{job.company}</h1>
                                <div className="vertical_line"></div>
                                <div className="resume-year">
                                    <h1 className="resume-start">{job.startYear}</h1>
                                    <hr className="resume-line_job" />
                                    <h1 className="resume-end">{job.endYear}</h1>
                                </div>
                            </div>
                            <p>{job.description}</p>
                            <ul>
                                {job.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}
                            </ul>
                        </div>
                    ))}
                </div>
            </section>

            <div className="resume-line-phone"></div>

            <section className="end_bar">
                <div className="edu">
                    <h1 className='edu-course'>Opleiding</h1>
                    {resumeData.education.map((edu, i) => (
                        <div className="education-item" key={i}>
                            <h2>{edu.degree}</h2>
                            <p>{edu.school}</p>
                            <div className="resume-year">
                                <h1 className="resume-start">{edu.start}</h1>
                                <hr className="resume-line_job" />
                                <h1 className="resume-end">{edu.end}</h1>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="resume-line"></div>

                <div className="expertise">
                    <h1>Expertise</h1>
                    <div className="exp-items">
                        <ul>
                            {resumeData.expertise.map((skill, i) => <li key={i}>{skill}</li>)}
                        </ul>
                    </div>
                </div>

                <div className="resume-line"></div>

                <div className="reference">
                    <h1 id="ref-title">Referenties</h1>
                    {resumeData.references.map((ref, i) => (
                        <div className="person" key={i}>
                            <h1>{ref.name}</h1>
                            <h2>{ref.title}</h2>
                            <p><strong>T:</strong> Beschikbaar op aanvraag</p>
                            <p><strong>E:</strong> Beschikbaar op aanvraag</p>
                        </div>
                    ))}
                </div>

                <div className="resume-line"></div>

                <div className="download-resume">
                    <a href="" className="download" target="_blank">
                        <h1>Download mijn CV</h1>
                    </a>
                </div>
            </section>
        </div>
    </>
}

const resumeData = {
    contact: {
        email: "Contact@LarsTokkie.nl",
        location: "Zuid-Holland, Nederland",
        languages: ["Nederlands (Moedertaal)", "Engels (Vloeiend)"]
    },
    profile: `Enthousiaste en oplossingsgerichte programmeur met een passie voor zowel low-level talen zoals C++ en Rust als het 
          integreren van software met hardware. Ervaren in het ontwikkelen van efficiënte oplossingen voor uiteenlopende 
          uitdagingen — van eenvoudige, repetitieve processen tot complexe problemen die een doordachte aanpak vereisen.`,
    experience: [
        {
            title: "Stage Software Ontwikkelaar",
            company: "Digitect",
            startYear: "2024",
            endYear: "heden",
            description: "Stage bij Digitect met focus op Java-ontwikkeling. Betrokken bij het maken van tools voor het omzetten van YAML-bestanden naar Java-klassen.",
            bullets: [
                "Tools ontwikkeld voor het verwerken van YAML naar Java code",
                "Processen geautomatiseerd om data efficiënter te verwerken",
                "Samengewerkt aan enterprise-level Java-applicaties"
            ]
        }
    ],
    education: [
        {
            degree: "HBO ICT Technische Informatica",
            school: "Hogeschool Utrecht",
            start: "2023",
            end: "2027"
        },
        {
            degree: "HAVO Technasium",
            school: "Groene Hart Lyceum, Alphen aan den Rijn",
            start: "2018",
            end: "2023"
        }
    ],
    expertise: ["C++", "Go", "Web Development"],
    references: [
        { name: "Marcel Grauwen", title: "Eigenaar Digitect" },
        { name: "Thomas Nieboer", title: "Product Owner" }
    ]
};
