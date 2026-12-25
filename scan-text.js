// Local closed-vocabulary OCR for the Chinese Pokémon detail panel.
// Models are quantized word features from Noto Sans SC Bold. No player screenshots.
(()=>{
  'use strict';
  const clamp=x=>Math.min(1,Math.max(0,x));
  const unknown=()=>({id:'',confidence:0});
  function standardize(x){
    let mean=0,total=0;
    for(const a of x)mean+=a;
    mean/=x.length;
    for(let i=0;i<x.length;i++){x[i]-=mean;total+=x[i]*x[i]}
    total=Math.sqrt(total)||1;
    for(let i=0;i<x.length;i++)x[i]/=total;
    return x;
  }
  function unpack(list){
    return list.map(([id,length,s])=>{
      const bytes=atob(s),pixels=new Float32Array(bytes.length*4);
      for(let i=0;i<pixels.length;i++)pixels[i]=(bytes.charCodeAt(i>>2)>>(6-2*(i%4)))&3;
      return {id,length,w:pixels.length/12,pixels:standardize(pixels)};
    });
  }
  const skills=unpack([
    ["helperBonus",4.0,"GQMAFaAWCUKqYG6/x/+garrTqnCuZ0FdAH5rQ750rmdBXlQaukNpv76LB//4vv/j73cq6gANADpyg/93OqsFXlVmF0OrdjlbD//9EaMDaXYq6gANAL//5/+mf/+ADQBW+Var5mDGgK0AG65ap+pgxkC4AHkG0YKt"],
    ["helperBonus",4.0,"DRVAFbQHGAFVIP/v0/+kNz/i/3ReaoFaACulokA0bqqBWlQbadL+v66o0//8fx9CuXuuqtAKAGe9AnkzeGpFWlUBYAJ6M3rqS//+arqidnM664AKAGr6knZnNNKACgAB6AOmlzTfQG4AL0uTq9oQ0AB5ACgBkpmd"],
    ["fruitS",4.624,"JJDBVVQaRQBVUAACb4wu+0P8kB6rQbh5pcKadL/qkdV0Luvvvi//Q63tGqpDQDWlwpp0Kp3H//44A6usL/9H/+gaqkL4f2rBWlR/64HaaAfra3y//9HUdB77gAulZcB/0H/DQaukELJbTB6rQqh4L/+H7ib5y4otH53RWlUbgmU4EKBGRUVqqpAA"],
    ["fruitS",4.624,"JAGBVVQZiABVUAACVRwu+0OowB6rQbh69tKadG6ekdV0LuvW/S//RvrtGqpDQDahwpp0f63H//44A56cL/9Kl9gaqkL4fdrBWlQdW4HaaAfrjny//9f8tB77gAu18cB/0DaHAaukELZmHB6rQfT4L/+H7icGi4otbrnhWlUbgkBkEKBGAgVqqpAA"],
    ["expR",5.909,"VVVACQAAAAAAAJgpBqmC/v9avqSqWRhqQ3etOqcCQ2h6qtP9OKLvT8rg790NDZGddk0As0sKF7qDZr91NkLgeDQA7Cwp/v+Ovd7670VgUP8C4LXic1g7939ruSvpA6gLgv8NxeDqna2MkGu0DQB7C1ARckNpdjYyQCiQNAKNLAH//4/+mPnJAtJY/00ssAFv1S2+Y1okbQvSqWBlgAbnpbn6hCSRkBoAAAAAADkG4YKt"],
    ["expR",5.909,"VVVACgAAAAAAAAwkAVSC/v9avqSqSRlqQ3b+L/dCQ2h6qtP9OLHvhu1ooA0NDaGddk0Ad0cLC13S/791NoLgeDQA7Bws/D4K5e7670VgUP8C4HXiO9Aqk39ruSvpA6gLgf9AmACuzO2MoGu4DQA7B1AquqJ3czYygCigNALOHACr6onZnPnKAtKY/44scAAe0Ctpc1oobgviqWBlgAbi6Or2hCSQkBpAAAAAACkBopmd"],
    ["expR",7.0,"VVVACgAIVUVQoAUJADCQBVIL+/1q+pHL/WsPAKrqN2/i/3QkNoeqrSgDgTKoHa6Ru1ooA0NDaGddl3SwN7XiiugLXdL/v3U2guB4vn+Davp45dPw+CuXu+v9FYFG3ho2BQeOrSO9Aqk39ruSvpA5VZf2ZhjV0CYAK7M7Yyga7gvr/QJ2kY/9Krqid3M2MoAooFAJBqZsGOXSr6onZnPnKAtKYaCQZlHBjq0B7QK2lzWihuC+uq6gdr4Z6uG4ujq9oQkoJAaUCqoeVVGqqikBopmd"],
    ["expSleep",5.909,"UFpFRVQAAAAAAJgpCqmD5/k/f/GqGBiqQ2etOqcNgoDdwcf9dOLvT4rQ7906v/O3qxwAp0oOGrqDab/p6k7e6HAB6Cgp+/+Ovd9rvjdzQf4D0KXTY2g793+v/P3/16QPQv4dhdDq3bZ6k3dpHAB6C1ARYkNpduv/ztygcAOdKAH//4/+m+WlP3KV/104oAVvlW2+bBrkkvvWqWBigAbnpbn6gGqQBkoAAAAAAHkG4YKt"],
    ["expSleep",5.909,"UFpFRVQAAAAAAAwgAVSD5/kvf/GqWBhqQ3L+L/dNgoCdwcf9OKLvSu1ooA06v/K3qx0At0sKC1nS/r/p6ore6HQB7Cwp/D4K5e9rviZyQf4C0LXie9Ank3+v/L3/16QPQv8AmACezPZ6kndpHQB7C1AquqJ2c+v/ytygdAKdLACr6onZn+WlL3aV/10osAAe0DtpfBrkkfvWqWBhgAri6Or2gGqQBkYAAAAAACkBopmd"],
    ["expSleep",7.0,"UFpFRVQYVQVQkAkNADCABVIPn+S9/8KP/G4eAOrpNy/i/3TYKAncHDQHQWO4Ha6Su1ooA06v/K3qynHgZuHiiugLWdL+v+nqSt7o/n+Gavp41sfw+CuXva74mckG3h1qBQeOrCe9Ank3+v/L3/15lYf2mSjVwCYAJ7M9nqSd2k/b/AN2kY/8Krqid3Pr/8rcoFANBrNsGNXCr6onZn+WlL3aVaDQpxGBjqwB7QO2l8GuSR+9+q6Rer4a6uK4ujq9oBqkAZGEGqkZVVGqqikBopmd"],
    ["energy",6.0,"IAZAHABVVUCGACYKQqpgef5AHAB//9KPqTZ606pwFWgFbVRwANdeqT4rQ790AVlL//xxVNH//Bq6g2m/p//RbVx3/NLKXH6/4693dWlAKBx3HNeKbDY1g793AGlAOBh3HNuL/HYXQ6t2Gf/AdCh3/NGHlBFiQ2l2KYHAsChxVNGfvH//4/+mdYHB0ChwANGbtFb5Vtvmof/HgrR//9Gb+RuelufqUZaGAaB1VdGZGXkG4YKt"],
    ["energy",6.0,"IAZAHAAVVVCQAAMIAFUgef5AHAB//9H//Tcv4v90BWgBbVRwANOVVCu1ooA0AV1H//xxVNb/+Atd0v6/p//RbVxz/NDqqD8Pgrl7dV1AKBxzDNDlaCe9Ank3AF1AKBxzDNC/+AJgAnszGf/AdBhz/NB5ZCq6ondzKYHAsChxVNH6tCr6onZndYHB0ChwANFq0AHtA7aXof/HgrR//9a/6RuLo6vaUZaGAaB1VdaQWSkBopmd"],
    ["energy",6.0,"IAZAHAAYYACQAAMIAFUgef5AHAAYdUH//Tcv4v90BWgBbVQu/+OVVCu1ooA0AV1H//x+ogb/+Atd0v6/p//RbVy6p0DqqD8Pgrl7dV1AKByo65DlaCe9Ank3AF1AKBwo6pC/+AJgAnszGf/AdBgZqoB5ZCq6ondzKYHAsCgbSwH6tCr6onZndYHB0CgaHoFq0AHtA7aXof/HgrQYeda/6RuLo6vaUZaGAaAYYFaQWSkBopmd"],
    ["dream",6.0,"WWlAHABVCAGCgCYKQqpg///ADgC+rpGCgDZ606pwGmkGrqAkqpGCgD4rQ790e7tH//QwYkH//Bq6Q2m/e7tAALB0Y0HqqH7/4693FVUAAtC+u8GAADY2g793///AB0DmyYLVUHYXQ6t216nAHgCmXlL/4BFjQ2l2br1AeABm/9KAoH//4/+mBrQH4AB+DQNAoFb5Vqvma9AKuq11DQsAoBueVqfqaQAEGqgQDQUAoHkG4YKt"],
    ["dream",6.0,"DAoACQBVCQCBwAMJAFUgv7/QCwB+r5DBwDcv4v90bl+Cq6QYapDBwCu1ooA0f2+D//gkMYD//Qtd0v6/rXqQAHQ1MoDqqT8Pgrl7CZUAAeB/e9DAACO9Amk3B+oAA4C3llHlUAJgAnszLltACwB3WlH/8Cq6ondzJ14AfAA3v+LAcCr6onZnAvgC8AA/CgKAcAHtAraXb9AHfqo5CgdAcBuLo6vaOQABCqkQCgIAcCkBopmd"],
    ["speedS",4.624,"GQMCQoAQGAAHAAAG6/w0HAt//Sq6kbiuZ0eVlClpQ6qpPurmcP//0C/8NddTQL6LD6pUVqnDvvk4Aq6gtJAPquw11wL4OqsDSQApvoNP4AfjlbA0kAKL9DaqQAsq6gNJACupx364ELf/9DSgAqGEceoHrmHGQ0v8q6qab+kfhgxkJBVEGqlaRtAA"],
    ["speedS",4.624,"DRVCQYAQGAAHAAAP/vwkHQdv/Sq6kbheZkaVlCltQ6qpPubqqL//0C/8NddTQK6kyqpUVqnDvvk4Cuqt5KALquw01wL4eGpCSgAZvoNP8AfnrqQkoAGL9DaqQAs660JKABrZ0364ELNNJCSgAuGEcesH7jTfQkv9u6qWb+kfgQ1AJBVFGqlWVtAA"],
    ["speedM",4.854,"GQJCQYAQDQABgAAAG6/0kDQOf/xq+pKAquZ0aVlR1eUeqqTwPrmdL//4F/+HbbQ9H66LSqtUFd2h775Oisq6g5GAH3uocZsDs7OqsCRgANv5HH+A3dzlbAkYADH+B2qkNucq6gJGAA3doZ6uDXXf/+CRgAeTRKHuA0h2DGgkf+e6qjW/lJAZgxkJBVBBqoikbQAA"],
    ["speedM",4.854,"DRVBgIAQCQABgAAAP/v0YCgOf/wq+pKApeaoKVVR1eUeqqTwPbqqH//8E/+HbbQ9H66o2rdUFN6h775OiuuqtqHAH3uocdcDs7eGpBhwANr5HH+A3d3rqQYcADX/B2qkNuc664GHAA7ZoZ6uDXXNNKBhwAeSRKHuA0xzTfgYf+e+qmm/lJAYQkAGBVCBqomkbQAA"],
    ["skillS",6.624,"JBgCgkAgVUAJACRVQAhQAANF1DcqghZkf//STqwb2gG4ev/LuuS7q4ZdmGn7x/CgLu/V1KqkS6modqqL3mwXCgNANG1BUq02q5FvJCSqgHCgOAOv/H9ah6q5GepCmql//+L4vdKHdkS6nou/7X6ulrqpB+tKdHtri379EZRLidQKCgALND4HttChzoavqSTfwKCgELNH4Hdkkiq0avqSXsAdCgfuduuWdq0nH5AKAHa+l4CgH4oUGGtagpJcAKAGYKkgCgAA"],
    ["skillS",6.624,"JBgCgkA1VUAJACRVQAhQAANF1Dcqg269f//STqwb2gG4ev/LuuR2ZkZdmGn7x/CgLu/V1KqkS/6kdqqL3mwXCgNANG1BUq02bkFvJCSqgHCgOAOv/H9ag6/9GepCmql//+L4vdKHdkR/V0u/7X6ulrqpB+tKdHtri2Z0EZRLidQKCgALND4HttD2u0avqSTfwKCgELNH4Hdkl3rlavqSXsAdCgfuduuWdq01KpAKAHa+l4CgH4oUGGtaggIYAKAGYKkgCgAA"],
    ["skillS",6.624,"JBgCgkAcFQAJACRVQAhQAANF1Dcqgcf0f//STqwb2gG4ev/LuuRtd0ZdmGn7x/CgLu/V1KqkS/c0dqqL3mwXCgNANG1BUq0sc0FvJCSqgHCgOAOv/H9agtY0GepCmql//+L4vdKHdkQ/Y0u/7X6ulrqpB+tKdHtriuo0EZRLidQKCgALND4HttDco1avqSTfwKCgELNH4Hdklc02avqSXsAdCgfuduuWdq0dw6AKAHa+l4CgH4oUGGtagZQZAKAGYKkgCgAA"],
    ["skillM",6.854,"JBwBgoAUWEAHAAwVUAYkAAAJF1DpqwUnYP//w16oG9oCgKev/XuuRqrtFamR564fgoDwP/V1HroV93dKe3T91oCgoD0fJF1BVuoprqCbmA0qoCgoDorKv/H+ak+vqCaqA1qpv//js7vdKHaoR+3tOv/i+rpa66Td3tKdHuqyq7+EWUS1nQCgoDbnJD4HuuBk1tKrqg134DQoDXXJH4HaoYV95Krqg27AHAoDTHduvXauobW7AHAB3fpeAoCQGoUGHdKkaGeAHACmGpYAoAAA"],
    ["skillM",6.854,"JBwBgoAoVVAHAAwVUAYkAAAJF1Dpqwp+uP//w16oG9oCgKev/XuuRqpcFamR564fgoDwP/V1HroV++sKe3T91oCgoD0fJF1BVuopaoCbmA0qoCgoDorKv/H+aku//CaqA1qpv//js7vdKHaoQ/loOv/i+rpa66Td3tKdHuqx6soEWUS1nQCgoDbnJD4HuuCpt4Krqg134DQoDXXJH4HaoZq6pKrqg27AHAoDTHduvXauopHeAHAB3fpeAoCQGoUGHdKkUFJAHACmGpYAoAAA"],
    ["skillM",6.854,"JBwBgoANFQAHAAwVUAYkAAAJF1DpqwNP4P//w16oG9oCgKev/XuuRedoFamR564fgoDwP/V1HroV/tYKe3T91oCgoD0fJF1BVuodNYCbmA0qoCgoDorKv/H+akeNYCaqA1qpv//js7vdKHaoQvdYOv/i+rpa66Td3tKdHuqx+cYEWUS1nQCgoDbnJD4HuuCdcZarqg134DQoDXXJH4HaoZNoaarqg27AHAoDTHduvXauoN0fAHAB3fpeAoCQGoUGHdKkNgKAHACmGpYAoAAA"],
    ["ingS",6.624,"AJABwCQgVUAJACRVQAhQAAAuABwDQhZkf//STqwb2gG4G60G1Xi7q4ZdmGn7x/CgLuvu/b+/26modqqL3mwXCgNArq6C0HQ2q5FvJCSqgHCgOAHq4D4PR6q5GepCmql//+L4HqoH9fS6nou/7X6ulrqpB+Hq4K13S379EZRLidQKCgALHatNzjShzoavqSTfwKCgELHL4FyDQiq0avqSXsAdCgfuL9tBwbQnH5AKAHa+l4CgH4GUJBwOApJcAKAGYKkgCgAA"],
    ["ingS",6.624,"AJABwCQ1VUAJACRVQAhQAAAuABwDQ269f//STqwb2gG4G60G1Xh2ZkZdmGn7x/CgLuvu/b+/2/6kdqqL3mwXCgNArq6C0HQ2bkFvJCSqgHCgOAHq4D4PQ6/9GepCmql//+L4HqoH9fR/V0u/7X6ulrqpB+Hq4K13S2Z0EZRLidQKCgALHatNzjT2u0avqSTfwKCgELHL4FyDR3rlavqSXsAdCgfuL9tBwbQ1KpAKAHa+l4CgH4GUJBwOAgIYAKAGYKkgCgAA"],
    ["ingS",6.624,"AJABwCQcFQAJACRVQAhQAAAuABwDQcf0f//STqwb2gG4G60G1Xhtd0ZdmGn7x/CgLuvu/b+/2/c0dqqL3mwXCgNArq6C0HQsc0FvJCSqgHCgOAHq4D4PQtY0GepCmql//+L4HqoH9fQ/Y0u/7X6ulrqpB+Hq4K13Suo0EZRLidQKCgALHatNzjTco1avqSTfwKCgELHL4FyDRc02avqSXsAdCgfuL9tBwbQdw6AKAHa+l4CgH4GUJBwOAZQZAKAGYKkgCgAA"],
    ["ingM",6.854,"AJAAwCgUWEAHAAwVUAYkAAAAvAAwCgUnYP//w16oG9oCgKG60F1W1qrtFamR564fgoDwPvu/b+/593dKe3T91oCgoD0frq6B0HgprqCbmA0qoCgoDorHqoC8Lg+vqCaqA1qpv//js7HqoD6eh+3tOv/i+rpa66Td3Hq4G16iq7+EWUS1nQCgoDbnHauNyyhk1tKrqg134DQoDXXHL4EySgV95Krqg27AHAoDTHL9tAwKgbW7AHAB3fpeAoCQGGUJAwKQaGeAHACmGpYAoAAA"],
    ["ingM",6.854,"AJAAwCgoVVAHAAwVUAYkAAAAvAAwCgp+uP//w16oG9oCgKG60F1W1qpcFamR564fgoDwPvu/b+/5++sKe3T91oCgoD0frq6B0HgpaoCbmA0qoCgoDorHqoC8Lgu//CaqA1qpv//js7HqoD6eg/loOv/i+rpa66Td3Hq4G16h6soEWUS1nQCgoDbnHauNyyipt4Krqg134DQoDXXHL4EyShq6pKrqg27AHAoDTHL9tAwKgpHeAHAB3fpeAoCQGGUJAwKQUFJAHACmGpYAoAAA"],
    ["ingM",6.854,"AJAAwCgNFQAHAAwVUAYkAAAAvAAwCgNP4P//w16oG9oCgKG60F1W1edoFamR564fgoDwPvu/b+/5/tYKe3T91oCgoD0frq6B0HgdNYCbmA0qoCgoDorHqoC8LgeNYCaqA1qpv//js7HqoD6egvdYOv/i+rpa66Td3Hq4G16h+cYEWUS1nQCgoDbnHauNyyidcZarqg134DQoDXXHL4EyShNoaarqg27AHAoDTHL9tAwKgN0fAHAB3fpeAoCQGGUJAwKQNgKAHACmGpYAoAAA"],
    ["invS",6.624,"JAwAKAAAkAFVVBhVQAlgAAJG5FeVQA0Af7vCjqwb2gC4uf/L//0A0AZqHGn6x/CgLuvRwAoAAA0Aab/L7mwXCgNAJv/g//QA/4aaHCiqgHCgOAKVeC5XQA5UZrrCmql//+L4vqub+rQA0AY66H6ulrq5B+tfvVqrQA0AZ6rbidQGCgALJJJAqrQA0AaqeCjfwKCgELJHJAqrQA0AYKeCntAdCgfudBdAkHS//+YL3Wq+l4CgG4YA8AkeBVVVYKSWYKkgCgAA"],
    ["invM",6.854,"JAwAGAAAoAFVVQkVUAIUAAAJF5FbVUAoAL77g06sG9oCgKuf/X//4AoAJnSh568fwoDwPvQ0AdAAAoAJz/j91sBgoD0fJv/g//gAv9KzSg0qoBgoDorKVaS5WgApUJ3rg1qpv//js7vquX+rgAoAJruS+rpa6qTd3tfvmqqgAoAJrey0nQCgoDbnJKJAurgAoAK3LQ134DQoDXXJHJAurgAoAJDXQ27AHAoDTHdBZAoGh///JH6x3fpeAoCQGYAtAoPQVVVJGQimGpYAoAAA"],
    ["invL",6.578,"JAwAGAAAkAFVVBhVUAUgAAJG5FeVUA0AP7rRiq0H5wGAuf/H//0A0AN2DS260/RwLAvQ0AsAAA0ANn/X6l0TRwLAJv/g//QA/8OmDRhqkDRwLAKVaC5XQA5UN3rR2qk///LAvquX+rQA0AM7qG+uorq6LAtfvVqrQA0AN6anxaQDBwLAJJJAqrQA0AOmOBib0HBwLAJHJAqrQA0AMGKBjpAOBwL/dBdAoHS//+ML3imuosBwGqYAsAoPBVVVMKRSVGokBwAA"],
    ["lvS",6.624,"JBgCgkAkKAGFVCRVQAhQAANF1Dcqg/v9KL+CTqwb2gG4ev/LuuSuu0NjJGn7x/CgLu/V1KqkRZpgujNL3mwXCgNANG1BUq0v/0vTfSSqgHCgOAOv/H9ahV5UKnXSmql//+L4vdKHdkS//9e3TH6ulrqpB+tKdHtrgVXkqr2LidQKCgALND4HttB//8VqtCTfwKCgELNH4HdkkODQq9tCXsAdCgfuduuWdq0HXQne7Xa+l4CgH4oUGGtagBPARJSWYKkgCgAA"],
    ["lvS",6.624,"JBgCgkAkKAGFUCRVQAhQAANF1Dcqg/v9KP9CTqwb2gG4ev/LuuSuu0NHdGn7x/CgLu/V1KqkRZpgdncL3mwXCgNANG1BUq0v/0vXeSSqgHCgOAOv/H9ahV5UbHXSmql//+L4vdKHdkS//9OXXH6ulrqpB+tKdHtrgVXkvb6LidQKCgALND4HttB//8Vd9CTfwKCgELNH4HdkkODQb9tCXsAdCgfuduuWdq0HXQtq7Xa+l4CgH4oUGGtagBPAAWSWYKkgCgAA"],
    ["lvM",6.854,"JBwBgoAYDACRVAwVUAYkAAAJF1Dpqwv7+DX/Q16oG9oCgKev/XuuR6d1KlnB564fgoDwP/V1HroUWtkO2mD91oCgoD0fJF1BVuof/8firg0qoCgoDorKv/H+akVtVHmmw1qpv//js7vdKHaoR///P6xi+rpa66Td3tKdHuqwVW0Or6S1nQCgoDbnJD4HuuA//+FnfA134DQoDXXJH4HaoYLRwOvPA27AHAoDTHduvXauoCmgea7h3fpeAoCQGoUGHdKkALgFFgimGpYAoAAA"],
    ["lvM",6.854,"JBwBgoAYDACRVAwVUAYkAAAJF1Dpqwv7+Db/A16oG9oCgKev/XuuR6d1GSqB564fgoDwP/V1HroUWtkJmqD91oCgoD0fJF1BVuof/8fyrg0qoCgoDorKv/H+akVtVHSmw1qpv//js7vdKHaoR///Hnyi+rpa66Td3tKdHuqwVW0fn7S1nQCgoDbnJD4HuuA//+JbfA134DQoDXXJH4HaoYLRwH+eA27AHAoDTHduvXauoCmgOe7h3fpeAoCQGoUGHdKkALgEJgimGpYAoAAA"]
  ]);
  const natures=unpack([
    ["Lonely",3.0,"KAkABgAAYAKA0H//4//+La6XVVo2mavurRpVkf/4qtDQvv0Kqk6NDQoY0NVoKP/b/twOq4KOXSpKgOq4KNDTrbQVtVKNDWabQr/qKP/Wou0bi5KNWR0gU5Aa"],
    ["Adamant",2.0,"VVVAwMD//8f0wNCBxdbk1dXL+/zb+sdk3NHBwzbc3/nHu9zdGcbl7N/5yurs1VHK607//8DLD+VWwMkG"],
    ["Adamant",2.0,"VVVCQ0D//8JDQNCBx5eU1dXL7/Tb+sJDJNHBwpsk3/nL72TdGctL9N/5wkpk1VHCXCr//8e4K+VWxmAe"],
    ["Naughty",2.0,"VVVQA0B/r6BXVQAaQv/+VXrSh02/tdKDSDZ60v/8NnXSrWg2etKdNGe60kvgq2qDR9CUddd+vgCQkWQa"],
    ["Naughty",2.0,"FRVAAwC/f9FXVQAJAv/+VX/Sh03/tdKDSHZ60v/8NnnSqWh2edJddGZtk0vgq11HB9DVdtt+vkCQlWQa"],
    ["Brave",2.0,"FVUBVJBqvga40Ab4ACnqO/9L/u5660drjXbnQ/vcf/9DaewggkP4uGvqQ2l0W5eL/bhuF0pq3qQeACpF"],
    ["Bold",2.0,"ANACk5AA0AfatADQBq/+auqX/Zm//9fuVQHwBq66AvQHrakDaAftVQsdBqqpLQtKqu24A9q6mWAAieaZ"],
    ["Bold",2.0,"ANABUVQA0AP3/QDQAzdJauqTt0m//9O3/QHwAzddAvQHt0kDaAe3rQsdBzapLQtGNAC4A9q6qmAAhaaq"],
    ["Impish",2.0,"IYAAkAB6lUD6qgf/0uqlDoDXv/jq6daqpGO00ap0A/rRqnQlddGrZDd60//kc/7QuiqgVseqn1ALgihK"],
    ["Impish",2.0,"IYAAkAB6lUDqqQf/0uqpDoDXqqTq6dpVVGO00v/wB/rQVXAlddAAcDdpwAAwc/7AADagVsAALlAPgAAd"],
    ["Lax",2.0,"IJJBVVQ250P//K66kVpUtvuACgBqdoFaVL771//+RJVRX1T//9AfQFf5QDnQHu5B8LS40tfQPlCQRgAJ"],
    ["Lax",2.0,"FWpBVVQ/+kP//DRQAVpUNKAACgBwoAFaVH//x//+JaVBX1QUogAfQCijQDnQcKHB8LSS4NfQPgPQBgAJ"],
    ["Relaxed",2.0,"CRgBVFUdLVLt6zt/4u3ru/nCnetrX0L9/ytPQpVXKnriXtcUoFJe1yp1wl6XeibiXtenq2Jp6wKpAlVe"],
    ["Relaxed",2.0,"CRgBhVUdLVDb/zt/4GADu/nDQwNrX0NrpytPQ2vnKnrjS9MUoFNftyp1w7dneibjUwOnq2NCGwKpA0Au"],
    ["Relaxed",2.0,"CRgBVFUdLVOd6zt/4+3/u/nDnddrX0OpqytPQ0MDKnrjf/cUoFNf1yp1w2+neibjtyenq2NTBwKpA0EO"],
    ["Modest",2.0,"BQAAkJALAAH05QOAB23+//+L+szX5oVX3NPiiq2o23aKrLjtP4u4dOQahzR00AKHvfjQG4mnjtAOSFIF"],
    ["Modest",2.0,"AcAAYKABwAD0pavqgu3/6urHWsnRwcb2zdHRwEbd0/XGnWzbLsOseO0Ow2g01AHBfbzQBofm3tAPQQJG"],
    ["Mild",3.0,"JKpBVVQVVUJdaD//wv/8aeqAHQAA0AuuuFbVVW1Vqqqb//5//+pnrQsNAHTgJv/R5bQeW4JapH//5//+JuuG0HVtA5JLtAwDQNA0Jb+Q//QP/0JpbQ5bQOV0"],
    ["Rash",2.0,"FVVABlQu+oAH/CmlQVtVLvpC//4ppUKbqS76QqtVKaVSh/0aquJFkCVYkl7QNmrTXJKjdtd4q1EDhmBp"],
    ["Rash",2.0,"FVUAClR//gAL/BQKAVpVGAoC//4oCQJbqSleQq9VL//DR/0AAcNWkP/5w17QqqWHKJIAF4e0qwAvRZBp"],
    ["Quiet",2.0,"ABgA0WigPAf/6XC6AeZmNteC5mkHqdv6rQEYRqWtFv+Du/81V4O5rnRLA2r9sL0D+amgLQMlkAAJA3XQ"],
    ["Quiet",2.0,"ABgA0ICgPAf55HC6Aed0NteC67kHqdv67QEYRqWuFv+Duv41V4O4qXRLA2r9sL0D+JWgLQMlkAAJA3bQ"],
    ["Calm",2.0,"IVVAWAB56oP5qgWZgbHrQaqAccfx5of+xyGqgfXHAVVA+ccW/9L+xzp517XHcnnWcf+r/+Bx21VVUHBB"],
    ["Calm",2.0,"daqBbAAt6sP1/wXqwHHrQdbBtcf16sf+xyWqQPXHAaqR+ccautL+xzZ117XXcnXWcf+n/+Bx1xVVUHBB"],
    ["Gentle",2.0,"YVVBFVV664Zq+gamhqW1QqqGp63yqoanWSGqRqetAVVGp50X/8anrTdpxqetc2nJpZmr/9kqnVVVVBoG"],
    ["Gentle",2.0,"daqGGqou6oaaugXrhqm1QZaGqv7164aqViGqRqp2AaqGqnYavsaqdjZpxqq2cmnGqLir/+ka3gVVVRZG"],
    ["Careful",2.0,"KA0AVagq/+H/pG1tRquqruvGq6mr6sH//OnqweusKOrB22wo68H//Crq0VtUKruhq6kp4tarqipAlqqq"],
    ["Sassy",2.0,"A0AACgBXlQAKAP//AA4A0AsKrqnqqw///vqvAB8A0AcAL4D6rwA6wOqrALTg0AcC4Lj//wuALuVbBgAJ"],
    ["Timid",2.0,"aHUABgB9qwAKAGr/4AoAf5qBiiR+qZHKKGrvkoocbpqDSg1+lUdKCpqqlgoHmqrQCgCfddBqAJ550D0A"],
    ["Timid",2.0,"aiqACgB7f9AKAHNw0AoAe3XRyjR7f9HKKHN00oodf3DTSg17etcKCmMqhgoHowAACgCrv+BqAJpqkD0A"],
    ["Hasty",2.0,"BwAFUqgf/AejaHgoBWP4v/8GpVUVVwbeuh//BY66FVcK2qkq6gra6RXRipr5aWXK5/jartuenkaoRASR"],
    ["Jolly",2.0,"AKAAYFVV5VK5/7//463HaaqDrdt924Ot/2jpg13HLebD/et9+4Nl/6utg2nHC14Dvoe9B9fbW6ABlgId"],
    ["Naive",2.0,"FVVAB0B//8P//hXlQFtUANAA6rhV5UD6uL//0OVoVfVA6qgC9AD6uAdsBuq+Hg9Gurq4B+G0fWAAkoAK"],
    ["Hardy",2.0,"d0kAGAD/2Qf//jtJAfZ0Hn/Xu76/3ZHrpa3Nk+uQro2Q66S/3JCqqF5cke+8bqjR66yv9dGbXJVjgeqs"],
    ["Hardy",2.0,"d0kACgD/3QVeVTtNB//+Hn/QKoC/3dC04K3Nluq+royW772/3NHaZF5Y0f/0bmjRyiSv9cHvtJVjgdVk"],
    ["Docile",2.0,"JFVABgAov8P//iiRwl6ZvZHCnt1pv8CbWCilwJroKJHHr+4pqsEaVb2/xquqoAAGq6oD/+AHAAFVUAcA"],
    ["Bashful",2.0,"ANAAYGD//8K6+eWVwq6pqvqBrqgV5QFtVD//S///VeVBuVWq6pH/+Cr6R5toOVdBb7g6q0FaaSqrQqqq"],
    ["Quirky",2.0,"IVqFUqh7+kejaAZlhWP4QqpGpVX2qkbeuiKvhY66AA4K2qkZblra6Sv/2pr5dBgK5/igaAuenlC0BASR"],
    ["Serious",2.0,"JFVQB0AYb+P//r5ZoFtUVdyQqqh+adC6uFV2wKVoalgAqqhpqoC6uGrmouquZ+Siurp/paG0fWQvQpAK"],
    ["Serious",2.0,"IAwAB0AoDAP//ggMAFtUAAwA6rj4HQD6uGgdAOVoGB4A6qgYLgD6uB43Ruq+HrKGurop0eG0fRCAUoAK"]
  ]);
  const traits=unpack([
    ["H",4.0,"GQMCQYAQHAACQG6/wkHQdv/iq+quZ0aVlCltUqqqrmdL//4B/9Keeb6LDqpUVp3Sr74q6g5KALru0o10OqsCSgAZvoJL9DlbAkoAGL+Cqqgq6gJKABrd0268f/+CSgAuXENOtGDGgkv9u6qna/lgxkJBVFGqlmlq"],
    ["H",4.0,"DRVCQYAQHAACQP/vwkDQdv/hq+peaoaVlCldUuqqbqqL//4B/9Keea6o2qpUVZ3Sr76uqt5GAL3u0o10eGpCRgAdv4KL9HrqQkYAHL+Cqqg664JGAB7d0268NNKCRgAuXENKtDTfQkf9e6qna/kQ1AJBVFGqlmlq"],
    ["V",5.0,"IAZAHAAVVVCGAAVVR5/kAcAH//0ouqDquAVoAW1UcADXXqkOVoAV1H//xxVNG//AqqSn/9FtXHP80cpdf//3VdQCgccxzXil0KqkAF1AKBxzHNeL/A22wZ/8B0GHP80YOUDrrCmBwLAocVTRn6wKuodYHB0ChwANGatB//ih/8eCtH//0Zf5FbVVGWhgGgdVXRmRpqqq"],
    ["V",5.0,"IAZAHAAVVVCQAAVVR5/kAcAH//0f/9DquAVoAW1UcADTlVQOVoAV1H//xxVNb/+AqqSn/9FtXHP80Oqof//3VdQCgccxzQ5WgKqkAF1AKBxzHND/+A22wZ/8B0GHP80HlkDrrCmBwLAocVTR+rQKuodYHB0ChwANJq0B//ih/8eCtH//1r/pFbVVGWhgGgdVXWkFlqqq"],
    ["V",5.0,"IAZAHAAYYACQAAVVR5/kAcACh1Qf/9DquAVoAW1ULv/jlVQOVoAV1H//x+pgb/+AqqSn/9FtXLqnQOqof//3VdQCgcqOuQ5WgKqkAF1AKBwo6oD/+A22wZ/8B0GCmqgHlkDrrCmBwLAoK0sB+rQKuodYHB0CgqHoJq0B//ih/8eCtCh51r/pFbVVGWhgGgGGBWkFlqqq"],
    ["F",5.0,"AJABwCgVYgFVVQBwAC8AHAKCuuR/utP//hutBtVpKw7Ryl0VqZvu/b+/4tC4HLrSnt2uroLQeL9/1uqtCbWB6qAvC4AnMG6q0JroHqoD5fgv44HKXTr+4ergrXqCRmgdf5EWVR2rTcsoP7uG93RquqHL4FySgDawuXNWq6ov20HAuBdvQB43AHABlCQcDkGWFAKC4AcA"],
    ["F",5.0,"AJABwCgIogFVVABwAC8AHAKByih/utP//hutBtVpKeVB2k0VqZvu/b+/4//9HKnSnt2uroLQeBbVRuqdCbWB6qAvC4AuqH6p0JroHqoD5fgH64HKnTr+4ergrXqAvXQcXkEWVR2rTcsoHb4B4eBquqHL4FySh4fQfno2q6ov20HAuGbrlQ52AHABlCQcDkBkGQGCkAcA"],
    ["S",7.0,"AkADQYAoJAFWIBaFAUWEAHAAHQA0XUNyqCuuRuSgGJ2D//5q6kev/LuuQ7HsbpoGqu0VqZv/9P1tSqpFLRuG6v593cKe3QHAA0bUFSrb9/1/2qKa6gm1gBwAOv/H9agDcgftmj6+oJroP/8L3Sh3ZEL+OGrZp+3tOv7irqC0p0e2uDRWhvnZqu/hFlUBwAND4HttA/u0bpyWjWxquqAcADR+B3ZFA3sBpokZ95arqv//y265Z2rRtvRv9dG1uwBwBVVUokGGtagZoUVWOBoZ4AcA"],
    ["S",7.0,"AkADQYAoJACKIAAJAYVVAHAAHQA0XUNyqBzTR/iQGfvj//5q6kev/LuuQp5kFVpGqlwVqZv/9P1tSqpFP//QA/5++oKe3QHAA0bUFSrRbVS/3aKWqAm1gBwAOv/H9agD6kLU2i7/4JroP/8L3Sh3ZEB+tClNo/loOv7irqC0p0e2uAvHAlnJerKBFlUBwAND4HttAtrgO9yam3hquqAcADR+B3ZFuH0H641q6parqv//y265Z2rWbvkQdtGR2gBwBVVUokGGtagGQdACKBgUkAcA"],
    ["S",7.0,"AkADQYAoJACKIAAJANFQAHAAHQA0XUNyqBzTR/iQDT+D//5q6kev/LuuQp5kFVpB52gVqZv/9P1tSqpFP//QA/5/tYKe3QHAA0bUFSrRbVS/3aHTWAm1gBwAOv/H9agD6kLU2h41gJroP/8L3Sh3ZEB+tClNovdYOv7irqC0p0e2uAvHAlnJfnGBFlUBwAND4HttAtrgO9ya1xlquqAcADR+B3ZFuH0H640Noaarqv//y265Z2rWbvkQdtDdHwBwBVVUokGGtagGQdACKA2BoAcA"],
    ["E",4.909,"AAAAAAFV3QJVUBVVKqJCSqB+/9LOrQ6rj/ix0+4OKoLT/0OVo4AdoNHb3uhZ5dCqpOACtDR2f7kHKqH////QfA1sHe6HmqkKqk6gHwP9C3ui5q5HbbOADtDkCt6pWauR66zgByg0AXaqBmrkKuo/4odNAA3rgYo0H/+KqJCSQBtv0GGdBW1UAAAAAAZpbRgPBqqq"],
    ["E",4.909,"AAAAAAAYNAJVUBVVKqJCSqC//9LOrQ6rj/ix0+4Wl1LT/0OVo4AdoNHSkJRZ5dCqpOACtDR0tDYHKqH////QfA1sva7XmqkKqk6gHwP9E6um5q5HbbOADtDkAuHQWauR66zgByg0Aui4BmrkKuo/4odNAEp3QYo0H/+KqJCSQAd4tGGdBW1UAAAAAAOYCBgPBqqq"]
  ]);

  // Fractional area pooling remains stable when messaging apps downsize screenshots.
  function pool(mask,stride,x0,y0,w,h,nx){
    const features=new Float32Array(nx*12),sx=w/nx,sy=h/12;
    for(let j=0;j<12;j++)for(let i=0;i<nx;i++){
      const l=i*sx,t=j*sy,r=l+sx,b=t+sy;
      let sum=0;
      for(let y=Math.floor(t);y<Math.min(b,h);y++){
        const dy=Math.min(y+1,b)-Math.max(y,t),offset=(y0+y)*stride+x0;
        for(let x=Math.floor(l);x<Math.min(r,w);x++){
          sum+=mask[offset+x]*dy*(Math.min(x+1,r)-Math.max(x,l));
        }
      }
      features[j*nx+i]=sum;
    }
    return standardize(features);
  }
  // Use local ink contrast: unlearned skills are muted even inside gold/blue cards.
  function textBox(image,scale,left,top,right,bottom,em,threshold=.1){
    const {data,width,height}=image;
    const x=Math.max(0,Math.round(left*scale)),y=Math.max(0,Math.round(top*scale));
    const w=Math.min(width,Math.round(right*scale))-x,h=Math.min(height,Math.round(bottom*scale))-y;
    if(w<12||h<6)return null;
    const mask=new Float32Array(w*h),bins=new Uint32Array(256);
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      const i=((y+v)*width+x+u)*4;
      const a=Math.max(data[i],data[i+1]);
      bins[a]++;mask[v*w+u]=a;
    }
    function quantile(p){
      let q=w*h*p;
      for(let i=0;i<256;i++){q-=bins[i];if(q<=0)return i}
      return 255;
    }
    const light=quantile(.8),dark=quantile(.035),contrast=light-dark;
    if(contrast<18)return null;
    let x0=w,x1=0,y0=h,y1=0;
    const cols=new Float32Array(w),rows=new Float32Array(h);
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      const i=v*w+u;
      const ink=clamp(((light-mask[i])/contrast-.11)/.84);
      mask[i]=ink;
      cols[u]+=Math.max(0,ink-.395);
      rows[v]+=Math.max(0,ink-.395);
    }
    for(let i=0;i<w;i++)if(cols[i]>threshold){x0=Math.min(x0,i);x1=i}
    for(let i=0;i<h;i++)if(rows[i]>threshold){y0=Math.min(y0,i);y1=i}
    const tw=x1-x0+1,th=y1-y0+1;
    if(tw<em*scale*.7||th<em*scale*.45||th>em*scale*1.43)return null;
    const cache=new Map();
    return {length:(tw/scale+3)/em,features(nx){
      if(!cache.has(nx))cache.set(nx,pool(mask,w,x0,y0,tw,th,nx));
      return cache.get(nx);
    }};
  }
  function rank(models,box,adjust=()=>0){
    if(!box)return [];
    const values=new Map();
    for(const {id,length,w,pixels} of models){
      const distance=Math.abs(box.length-length);
      if(distance>1.1)continue;
      const features=box.features(w);
      let match=0;
      for(let i=0;i<features.length;i++)match+=pixels[i]*features[i];
      const score=match-.31*distance+adjust(id);
      if(!values.has(id)||score>values.get(id).score)values.set(id,{id,score,match});
    }
    return [...values.values()].sort((a,b)=>b.score-a.score);
  }
  function result(candidates){
    if(!candidates.length||candidates[0].score<.16||candidates[0].match<.16)return unknown();
    const {id,score}=candidates[0],gap=score-Math.max(0,candidates[1]?.score??0);
    // A heuristic review score, not a calibrated probability.
    const confidence=Math.min(.99,.15+.5*clamp((score-.2)*2)+.35*clamp(gap/.21));
    return {id,confidence};
  }
  function findRows(image,scale,detail){
    const {data,width,height}=image;
    // Text shifts with the main skill's line count. Track all five baselines together.
    const py=Math.round(detail*scale);
    const a=Math.round(740*scale),b=Math.round(60*scale);
    const line=new Float32Array(a-b);
    const groups=[0,580].map(dx=>{
      const values=new Float32Array(a-b);
      for(let k=0;k<values.length;k++){
        const y=py-a+k;
        if(y<0||y>=height)continue;
        let m=0,v=0,n=0;
        for(let x=Math.round((279+dx)*scale);x<Math.round((484+dx)*scale);x++){
          const i=(y*width+x)*4,q=Math.max(data[i],data[i+1]);
          m+=q;v+=q*q;n++;
        }
        values[k]=clamp((Math.sqrt(Math.max(0,(v-m*m/n)/n))-5)/22);
      }
      return values;
    });
    const span=Math.round(201*scale),r=Math.round(17*scale);
    for(let j=0;j<3;j++)for(let i=0;i<line.length-j*span;i++){
      line[i]+=groups[0][i+j*span]+(j===2?0:groups[1][i+j*span]);
    }
    let best=0,base=null;
    for(let i=Math.round(55*scale);i<Math.round(220*scale);i++){
      let total=0;
      for(let j=-r;j<=r;j++)total+=line[i+j];
      if(total>best){best=total;base=i}
    }
    return best>r*2?(py-a+base)/scale:null;
  }
  function readSkill(image,s,x,y){
    if(y<28||(y+28)*s>image.height)return unknown();
    const getBox=t=>textBox(image,s,x-192,y-28,x+192,y+28,36,t);
    const {data,width}=image;
    let color=0,n=0;
    for(let j=Math.round((y-12)*s);j<=Math.round((y+12)*s);j++)for(let i=Math.round((x+183)*s);i<Math.round((x+209)*s);i++){
      const a=(j*width+i)*4;
      color+=data[a]-data[a+2];n++;
    }
    const rarity=color/n>29?'金':color/n<-9?'蓝':'白';
    const sub=window.AtlasEval.subskills;
    const candidates=t=>rank(skills,getBox(t),id=>{
      const def=sub.find(row=>row.id===id);
      return rarity===def?.rarity ? .06 : -.27;
    });
    const a=candidates(.1),guess=result(a);
    if(guess.confidence>=.76)return guess;
    // A single JPEG artifact at the edge can change the apparent text width.
    const best=new Map();
    for(const row of [...a,...candidates(.45),...candidates(.02)]){
      if(!best.has(row.id)||row.score>best.get(row.id).score)best.set(row.id,row);
    }
    return result([...best.values()].sort((a,b)=>b.score-a.score));
  }
  function effect(image,s,y,up){
    const {data,width}=image;
    let first=Infinity,count=0;
    for(let v=Math.round((y-30)*s);v<Math.round((y+30)*s);v++)for(let u=Math.round(807*s);u<Math.round(1202*s);u++){
      const i=(v*width+u)*4;
      if((up?data[i]-data[i+2]:data[i+2]-data[i])>65){
        first=Math.min(first,u);count++;
      }
    }
    if(count<130*s*s)return null;
    const scores=rank(traits,textBox(image,s,646,y-31,first/s-4,y+31,41));
    return scores[0]?.score>.17?scores[0].id:'';
  }
  function readNature(image,s,detail){
    const y=detail+244;
    const up=effect(image,s,y-40,true),down=effect(image,s,y+40,false);
    const neutral=up===null&&down===null;
    const attrs=window.AtlasEval.natures;
    function adjust(id){
      const item=attrs.find(n=>n.id===id);
      if(!item)return -1;
      if(neutral)return item.up ? -.12 : .06;
      return (up ? up===item.up ? .19 : -.10 : 0)+(down ? down===item.down ? .19 : -.10 : 0);
    }
    const ranked=rank(natures,textBox(image,s,200,y-33,507,y+33,41),adjust);
    const choice=result(ranked);
    const resolved=up&&down&&attrs.find(item=>item.up===up&&item.down===down);
    if(resolved&&choice.id!==resolved.id)return {id:resolved.id,confidence:choice.id ? .46 : .61};
    return choice;
  }
  // Brown lock badges are independent evidence for ambiguous level digits.
  function levelBounds({data,width,height},s,first,subskills){
    if(first===null||subskills.some(item=>!item.id))return null;
    const levels=window.AtlasEval.levels;
    let min=1,max=100;
    for(let i=0;i<levels.length;i++){
      const cx=172+(i%2)*580,cy=first+Math.floor(i/2)*201-62;
      if(cy<15||(cy+15)*s>=height)return null;
      let brown=0,total=0;
      for(let y=Math.round((cy-14)*s);y<Math.round((cy+14)*s);y++){
        for(let x=Math.round((cx-65)*s);x<Math.round((cx+65)*s);x++){
          const k=4*(width*y+x),r=data[k],g=data[k+1],b=data[k+2];
          if(r>98&&r<204&&g>54&&r-g>18&&g-b>9)brown++;
          total++;
        }
      }
      if(brown/total>.32)max=Math.min(max,levels[i]-1);
      else if(brown/total<.04)min=levels[i];
    }
    return min<=max?{min,max}:null;
  }
  function read(image,{scale:s,main,detail}){
    const subskills=Array.from({length:5},unknown);
    const visible=Number.isFinite(detail)&&detail>0&&detail<image.height;
    if(!Number.isFinite(s)||s<.15||s>2||!visible&&!(Number.isFinite(main)&&main>=0)){
      return {nature:unknown(),subskills};
    }
    // A clipped bottom section can still show the skill cards. Flag that fallback for review.
    const y=visible?detail/s:main/s+1220;
    const first=findRows(image,s,y);
    if(first!==null)for(let i=0;i<5;i++){
      const item=readSkill(image,s,352+(i%2)*580,first+Math.floor(i/2)*201);
      if(!visible)item.confidence=Math.min(.65,item.confidence);
      subskills[i]=item;
    }
    const nature=visible&&(y+275)*s<=image.height?readNature(image,s,y):unknown();
    return {nature,subskills,levelBounds:levelBounds(image,s,first,subskills)};
  }
  window.AtlasScanText={read};
})();
