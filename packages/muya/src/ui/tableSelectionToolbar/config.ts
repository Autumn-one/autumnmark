import alignCenterIcon from '../../assets/icons/align_center/2.png';
import alignLeftIcon from '../../assets/icons/align_left/2.png';
import alignRightIcon from '../../assets/icons/align_right/2.png';
import clearIcon from '../../assets/icons/format_clear/2.png';

export type TableSelectionToolType = 'left' | 'center' | 'right' | 'reset';

export interface ITableSelectionToolIcon {
    type: TableSelectionToolType;
    tooltip: string;
    icon: string;
}

const icons: ITableSelectionToolIcon[] = [
    {
        type: 'left',
        tooltip: 'Align Left',
        icon: alignLeftIcon,
    },
    {
        type: 'center',
        tooltip: 'Align Center',
        icon: alignCenterIcon,
    },
    {
        type: 'right',
        tooltip: 'Align Right',
        icon: alignRightIcon,
    },
    {
        type: 'reset',
        tooltip: 'Follow Column Alignment',
        icon: clearIcon,
    },
];

export default icons;
