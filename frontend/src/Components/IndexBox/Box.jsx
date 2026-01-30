import { NavLink } from 'react-router-dom'
import './Box.css'

export default function Boxes({data}){
    return <section className="projects">
        {
            data.map((d) => {
                return <Box data={d} key={d.item}/>
            })
        }
    </section>
}

function Box({data}){
    return  <NavLink to={`/projects/${data.item}`} key={data.item}>
        <div className="box" key={data.item}>
            <div className="year">
                <h1 className="start" >{data.start}</h1>
                <hr className="line" />
                <h1 className="end" >{data.end}</h1>
            </div>

            <div className="info_box">
                <div className="title">{data.title}</div>
                <div className="explain">{data.explain}</div>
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