import './Box.css'

export default function Box({data}){
    return <section className="projects">
        <a href="projects">
            <div className="box">
            <div className="year">
                <h1 className="start" >{data.start}</h1>
                <hr className="line" />
                <h1 className="end" >{data.end}</h1>
            </div>

            <div className="info_box">
                <div className="title">
                <h1>{data.title}</h1>
                </div>
                <div className="explain">
                <p>{data.explain}</p>
                </div>
                <div className="languages">
                    {
                        data.languages.map((l, i) => {
                            return <p key={i}>{l}</p>
                        })
                    }
                </div>
            </div>
            </div>
        </a>
    </section>

}