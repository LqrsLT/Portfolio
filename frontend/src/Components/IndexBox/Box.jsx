import { NavLink } from 'react-router-dom'
import React, { useRef, useEffect, useState } from 'react';
import './Box.css'

export default function Boxes({data}) {
    const containerRef = useRef(null);
    const [maxHeight, setMaxHeight] = useState(null);
    const [visibleCount, setVisibleCount] = useState(data.length);

    useEffect(() => {
        if (containerRef.current) {
            setMaxHeight(containerRef.current.offsetHeight);
        }
    }, []);

    const boxRefs = useRef([]);

    useEffect(() => {
        if (maxHeight == null) return;
        let total = 0;
        let count = 0;
        for (let i = 0; i < data.length; i++) {
            const box = boxRefs.current[i];
            if (box) {
                total += box.offsetHeight;
                if (total > maxHeight) break;
                count++;
            }
        }
        setVisibleCount(count);
    }, [maxHeight, data]);

    return <section className="projects" ref={containerRef} style={{height: '100%'}}>
        {data.map((d, i) => (
            i < visibleCount ? (
                <Box
                    data={d}
                    key={d.item}
                    ref={el => boxRefs.current[i] = el}
                />
            ) : null
        ))}
    </section>
}

const Box = React.forwardRef(function Box({data}, ref) {
    return  <NavLink to={`/projects/${data.item}`} key={data.item}>
        <div className="box" key={data.item} ref={ref}>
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
});