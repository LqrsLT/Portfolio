import { NavLink } from 'react-router-dom'
import './Box.css'

export default function Boxes({data}){
    return <section className="projects">
        {
            data.map((d, i) => {
                return <Box data={d} id={i}/>
            })
        }
    </section>
}

function Box({data, id}){
    return  <NavLink to="projects" key={id}>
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
    </NavLink>
}